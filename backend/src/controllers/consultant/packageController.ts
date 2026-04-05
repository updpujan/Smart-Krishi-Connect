import { Response } from 'express';
import ExpertPackage from '../../models/consultant/ExpertPackage.js';
import ExpertAvailability from '../../models/consultant/ExpertAvailability.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';

// Helper: check if expert has any availability that fits a given duration
const expertHasAvailabilityForDuration = async (expertId: string, durationHours: number): Promise<boolean> => {
  const availability = await ExpertAvailability.findOne({ expert: expertId });
  if (!availability) return false;

  const durationMinutes = durationHours * 60;

  const checkTimeRanges = (timeRanges: { startTime: string; endTime: string }[]): boolean => {
    return timeRanges.some(range => {
      const [sh, sm] = range.startTime.split(':').map(Number);
      const [eh, em] = range.endTime.split(':').map(Number);
      const slotMinutes = (eh * 60 + em) - (sh * 60 + sm);
      return slotMinutes >= durationMinutes;
    });
  };

  if (availability.mode === 'weekly') {
    return availability.slots.some(slot => checkTimeRanges(slot.timeRanges));
  } else {
    // specific_date mode - check future dates only
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return availability.dateSlots.some(ds => {
      const slotDate = new Date(ds.date);
      return slotDate >= today && checkTimeRanges(ds.timeRanges);
    });
  }
};

// @desc    Get all active packages (public)
// @route   GET /api/packages
// @access  Public
export const getPackages = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // Get all active packages
    const packages = await ExpertPackage.find({ status: 'active' })
      .populate('expert', 'name email avatar organizationName expertise')
      .sort({ createdAt: -1 });

    // Filter: only show packages whose duration fits the expert's availability
    const filteredPackages = [];
    for (const pkg of packages) {
      const expert = pkg.expert as any;
      if (expert && await expertHasAvailabilityForDuration(expert._id.toString(), pkg.duration)) {
        filteredPackages.push(pkg);
      }
    }

    res.json({
      success: true,
      data: filteredPackages,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get single package
// @route   GET /api/packages/:id
// @access  Public
export const getPackage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const pkg = await ExpertPackage.findById(req.params.id)
      .populate('expert', 'name email avatar organizationName expertise');

    if (!pkg || pkg.status !== 'active') {
      res.status(404).json({
        success: false,
        message: 'Package not found',
      });
      return;
    }

    res.json({
      success: true,
      data: pkg,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get expert's packages
// @route   GET /api/packages/expert/:expertId
// @access  Public (optional auth for owner)
export const getExpertPackages = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { expertId } = req.params;
    const isOwner = req.user && req.user._id.toString() === expertId;

    // Owner sees all (including disabled), others see only active
    const query: any = { expert: expertId };
    if (isOwner) {
      query.status = { $ne: 'deleted' }; // owner sees active + disabled
    } else {
      query.status = 'active';
    }

    const packages = await ExpertPackage.find(query)
      .populate('expert', 'name email avatar organizationName expertise')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: packages,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Create expert package
// @route   POST /api/packages
// @access  Private (Expert only)
export const createPackage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    // Check if user has expert role
    if (!req.user.roles?.includes('expert')) {
      res.status(403).json({
        success: false,
        message: 'Only experts can create packages',
      });
      return;
    }

    // Check max 5 non-deleted packages
    const existingCount = await ExpertPackage.countDocuments({
      expert: req.user._id,
      status: { $ne: 'deleted' },
    });

    if (existingCount >= 5) {
      res.status(400).json({
        success: false,
        message: 'You can create a maximum of 5 packages. Please delete an existing package first.',
      });
      return;
    }

    const { title, description, price, duration, expertise, customFields } = req.body;

    // Parse customFields if sent as JSON string
    let parsedCustomFields = [];
    if (customFields) {
      try {
        parsedCustomFields = typeof customFields === 'string' ? JSON.parse(customFields) : customFields;
      } catch {
        parsedCustomFields = [];
      }
    }

    // Parse expertise
    let parsedExpertise = [];
    if (expertise) {
      try {
        parsedExpertise = typeof expertise === 'string' ? JSON.parse(expertise) : expertise;
      } catch {
        parsedExpertise = Array.isArray(expertise) ? expertise : [expertise];
      }
    }

    const packageData: any = {
      expert: req.user._id,
      title,
      description,
      price: Number(price),
      currency: 'NRS', // Always NRS
      duration: Number(duration),
      expertise: parsedExpertise,
      customFields: parsedCustomFields,
      status: 'active',
    };

    // Handle image upload
    if (req.file) {
      // Extract relative path from base upload directory
      const relativePath = req.file.path.replace(/\\/g, '/').split('uploads')[1];
      packageData.image = `/uploads${relativePath}`;
    }

    const newPackage = await ExpertPackage.create(packageData);

    res.status(201).json({
      success: true,
      data: newPackage,
      message: 'Package created successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Update expert package
// @route   PUT /api/packages/:id
// @access  Private (Owner only)
export const updatePackage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const pkg = await ExpertPackage.findById(req.params.id);
    if (!pkg) {
      res.status(404).json({ success: false, message: 'Package not found' });
      return;
    }

    if (pkg.expert.toString() !== req.user._id.toString()) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    if (pkg.status === 'deleted') {
      res.status(400).json({ success: false, message: 'Cannot update a deleted package' });
      return;
    }

    const { title, description, price, duration, expertise, customFields } = req.body;

    if (title) pkg.title = title;
    if (description) pkg.description = description;
    if (price !== undefined) pkg.price = Number(price);
    if (duration !== undefined) pkg.duration = Number(duration);

    if (expertise) {
      try {
        pkg.expertise = typeof expertise === 'string' ? JSON.parse(expertise) : expertise;
      } catch {
        pkg.expertise = Array.isArray(expertise) ? expertise : [expertise];
      }
    }

    if (customFields) {
      try {
        pkg.customFields = typeof customFields === 'string' ? JSON.parse(customFields) : customFields;
      } catch {
        // keep existing
      }
    }

    if (req.file) {
      // Extract relative path from base upload directory
      const relativePath = req.file.path.replace(/\\/g, '/').split('uploads')[1];
      pkg.image = `/uploads${relativePath}`;
    }

    await pkg.save(); // triggers pre-save hook for serviceCharge/finalPrice

    res.json({
      success: true,
      data: pkg,
      message: 'Package updated successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Delete (soft) expert package
// @route   DELETE /api/packages/:id
// @access  Private (Owner only)
export const deletePackage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const pkg = await ExpertPackage.findById(req.params.id);
    if (!pkg) {
      res.status(404).json({ success: false, message: 'Package not found' });
      return;
    }

    if (pkg.expert.toString() !== req.user._id.toString()) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    pkg.status = 'deleted';
    pkg.deletedBy = req.user._id;
    pkg.deletedAt = new Date();
    pkg.deletionReason = pkg.deletionReason || 'Deleted by owner';
    await pkg.save();

    res.json({
      success: true,
      message: 'Package deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Toggle package active/disabled status
// @route   PUT /api/packages/:id/toggle
// @access  Private (Owner only)
export const togglePackageStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const pkg = await ExpertPackage.findById(req.params.id);
    if (!pkg) {
      res.status(404).json({ success: false, message: 'Package not found' });
      return;
    }

    if (pkg.expert.toString() !== req.user._id.toString()) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    if (pkg.status === 'deleted') {
      res.status(400).json({ success: false, message: 'Cannot toggle a deleted package' });
      return;
    }

    pkg.status = pkg.status === 'active' ? 'disabled' : 'active';
    if (pkg.status === 'disabled') {
      pkg.disabledBy = req.user._id;
      pkg.disabledAt = new Date();
      pkg.disabledReason = typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Disabled by owner';
    } else {
      pkg.disabledBy = undefined;
      pkg.disabledAt = undefined;
      pkg.disabledReason = undefined;
    }
    await pkg.save();

    res.json({
      success: true,
      data: pkg,
      message: `Package ${pkg.status === 'active' ? 'activated' : 'disabled'} successfully`,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

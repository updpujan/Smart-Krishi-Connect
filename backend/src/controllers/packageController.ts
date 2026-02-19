import { Request, Response } from 'express';
import ExpertPackage from '../models/ExpertPackage.js';
import User from '../models/User.js';
import { AuthRequest } from '../middleware/auth.js';

// @desc    Get all packages
// @route   GET /api/packages
// @access  Public
export const getPackages = async (req: Request, res: Response): Promise<void> => {
  try {
    const packages = await ExpertPackage.find({ isActive: true })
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

// @desc    Get single package
// @route   GET /api/packages/:id
// @access  Public
export const getPackage = async (req: Request, res: Response): Promise<void> => {
  try {
    const packageData = await ExpertPackage.findById(req.params.id)
      .populate('expert', 'name email avatar organizationName expertise');

    if (!packageData) {
      res.status(404).json({
        success: false,
        message: 'Package not found',
      });
      return;
    }

    res.json({
      success: true,
      data: packageData,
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
// @access  Public (returns all packages if requester is the expert, otherwise only active)
export const getExpertPackages = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const expertId = req.params.expertId;
    const isOwner = req.user && req.user._id.toString() === expertId;

    // If the requester is the expert themselves, return ALL packages (including disabled)
    // Otherwise, only return active packages
    const filter = isOwner
      ? { expert: expertId }
      : { expert: expertId, isActive: true };

    const packages = await ExpertPackage.find(filter)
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

// @desc    Create package (Expert only, Max 5 per expert)
// @route   POST /api/packages
// @access  Private (Expert)
export const createPackage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    // Check if user is expert
    if (!req.user.roles.includes('expert')) {
      res.status(403).json({
        success: false,
        message: 'Only experts can create packages',
      });
      return;
    }

    // Check if expert already has 5 packages (max limit)
    const packageCount = await ExpertPackage.countDocuments({
      expert: req.user._id,
      isActive: true
    });

    if (packageCount >= 5) {
      res.status(400).json({
        success: false,
        message: 'You have reached the maximum limit of 5 packages. Please delete or deactivate an existing package to create a new one.',
      });
      return;
    }

    const { title, description, price, duration, expertise } = req.body;

    if (!title || !description || !price || !duration) {
      res.status(400).json({
        success: false,
        message: 'Title, description, price, and duration are required',
      });
      return;
    }

    // Handle image upload
    let imagePath: string | undefined;
    if (req.file) {
      const baseUrl = process.env.BASE_URL || '';
      imagePath = `${baseUrl}/uploads/packages/${req.file.filename}`;
    }

    const packageData = await ExpertPackage.create({
      expert: req.user._id,
      title,
      description,
      price,
      currency: 'NRS',
      duration: duration || 1,
      expertise: expertise ? (typeof expertise === 'string' ? JSON.parse(expertise) : expertise) : [],
      image: imagePath,
    });

    const populatedPackage = await ExpertPackage.findById(packageData._id)
      .populate('expert', 'name email avatar organizationName expertise');

    res.status(201).json({
      success: true,
      message: 'Package created successfully',
      data: populatedPackage,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Update package
// @route   PUT /api/packages/:id
// @access  Private (Expert owner)
export const updatePackage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const packageData = await ExpertPackage.findById(req.params.id);
    if (!packageData) {
      res.status(404).json({
        success: false,
        message: 'Package not found',
      });
      return;
    }

    // Check if user is the package owner or admin
    if (packageData.expert.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Not authorized to update this package',
      });
      return;
    }

    // Build update data
    const updateData: any = { ...req.body };
    updateData.currency = 'NRS'; // Always force NRS

    // Parse expertise if it's a string (from FormData)
    if (updateData.expertise && typeof updateData.expertise === 'string') {
      updateData.expertise = JSON.parse(updateData.expertise);
    }

    // Handle image upload
    if (req.file) {
      const baseUrl = process.env.BASE_URL || '';
      updateData.image = `${baseUrl}/uploads/packages/${req.file.filename}`;
    }

    const updatedPackage = await ExpertPackage.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    ).populate('expert', 'name email avatar organizationName expertise');

    res.json({
      success: true,
      message: 'Package updated successfully',
      data: updatedPackage,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Delete package
// @route   DELETE /api/packages/:id
// @access  Private (Expert owner)
export const deletePackage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const packageData = await ExpertPackage.findById(req.params.id);
    if (!packageData) {
      res.status(404).json({
        success: false,
        message: 'Package not found',
      });
      return;
    }

    // Check if user is the package owner or admin
    if (packageData.expert.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Not authorized to delete this package',
      });
      return;
    }

    // Soft delete by setting isActive to false
    packageData.isActive = false;
    await packageData.save();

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


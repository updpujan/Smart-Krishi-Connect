import { Request, Response } from 'express';
import PackageRating from '../../models/consultant/PackageRating.js';
import ExpertPackage from '../../models/consultant/ExpertPackage.js';
import Subscription from '../../models/consultant/Subscription.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';

// @desc    Get ratings for a package
// @route   GET /api/ratings/package/:packageId
// @access  Public
export const getPackageRatings = async (req: Request, res: Response): Promise<void> => {
  try {
    const ratings = await PackageRating.find({ package: req.params.packageId })
      .populate('user', 'name email avatar')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: ratings,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Create or update rating
// @route   POST /api/ratings
// @access  Private
export const createRating = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const { packageId, rating, comment } = req.body;

    if (!packageId || !rating || rating < 1 || rating > 5) {
      res.status(400).json({
        success: false,
        message: 'Package ID and rating (1-5) are required',
      });
      return;
    }

    const packageData = await ExpertPackage.findById(packageId);
    if (!packageData) {
      res.status(404).json({
        success: false,
        message: 'Package not found',
      });
      return;
    }

    // Check if user has an active or past subscription to rate
    const subscription = await Subscription.findOne({
      user: req.user._id,
      package: packageId,
      paymentStatus: 'completed',
    });

    if (!subscription) {
      res.status(403).json({
        success: false,
        message: 'You must have purchased this package to rate it',
      });
      return;
    }

    // Check if rating already exists
    let ratingData = await PackageRating.findOne({
      package: packageId,
      user: req.user._id,
    });

    if (ratingData) {
      // Update existing rating
      ratingData.rating = rating;
      if (comment !== undefined) ratingData.comment = comment;
      await ratingData.save();
    } else {
      // Create new rating
      ratingData = await PackageRating.create({
        package: packageId,
        user: req.user._id,
        expert: packageData.expert,
        rating,
        comment: comment || '',
      });
    }

    // Update package average rating
    await updatePackageRating(packageId);

    const populatedRating = await PackageRating.findById(ratingData._id)
      .populate('user', 'name email avatar');

    res.json({
      success: true,
      message: 'Rating saved successfully',
      data: populatedRating,
    });
  } catch (error: any) {
    if (error.code === 11000) {
      res.status(400).json({
        success: false,
        message: 'You have already rated this package',
      });
      return;
    }
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Delete rating
// @route   DELETE /api/ratings/:id
// @access  Private
export const deleteRating = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const rating = await PackageRating.findById(req.params.id);
    if (!rating) {
      res.status(404).json({
        success: false,
        message: 'Rating not found',
      });
      return;
    }

    // Check if user owns this rating
    if (rating.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Not authorized to delete this rating',
      });
      return;
    }

    const packageId = rating.package.toString();
    await PackageRating.findByIdAndDelete(req.params.id);

    // Update package average rating
    await updatePackageRating(packageId);

    res.json({
      success: true,
      message: 'Rating deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// Helper function to update package average rating
async function updatePackageRating(packageId: string): Promise<void> {
  const ratings = await PackageRating.find({ package: packageId });
  
  if (ratings.length === 0) {
    await ExpertPackage.findByIdAndUpdate(packageId, {
      averageRating: 0,
      totalRatings: 0,
    });
    return;
  }

  const totalRating = ratings.reduce((sum, rating) => sum + rating.rating, 0);
  const averageRating = totalRating / ratings.length;

  await ExpertPackage.findByIdAndUpdate(packageId, {
    averageRating: Math.round(averageRating * 10) / 10, // Round to 1 decimal
    totalRatings: ratings.length,
  });
}


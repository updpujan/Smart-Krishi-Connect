import { Request, Response } from 'express';
import Subscription from '../../models/consultant/Subscription.js';
import ExpertPackage from '../../models/consultant/ExpertPackage.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';

// @desc    Get user's subscriptions
// @route   GET /api/subscriptions
// @access  Private
export const getMySubscriptions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const subscriptions = await Subscription.find({ user: req.user._id })
      .populate('package')
      .populate('expert', 'name email avatar organizationName')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: subscriptions,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get expert's subscriptions (clients)
// @route   GET /api/subscriptions/expert
// @access  Private (Expert)
export const getExpertSubscriptions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    if (!req.user.roles.includes('expert')) {
      res.status(403).json({
        success: false,
        message: 'Only experts can view their subscriptions',
      });
      return;
    }

    const subscriptions = await Subscription.find({ expert: req.user._id })
      .populate('package')
      .populate('user', 'name email avatar')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: subscriptions,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get subscription by ID
// @route   GET /api/subscriptions/:id
// @access  Private
export const getSubscription = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const subscription = await Subscription.findById(req.params.id)
      .populate('package')
      .populate('expert', 'name email avatar organizationName')
      .populate('user', 'name email avatar');

    if (!subscription) {
      res.status(404).json({
        success: false,
        message: 'Subscription not found',
      });
      return;
    }

    // Check if user is part of this subscription
    if (subscription.user.toString() !== req.user._id.toString() && 
        subscription.expert.toString() !== req.user._id.toString()) {
      res.status(403).json({
        success: false,
        message: 'Not authorized to view this subscription',
      });
      return;
    }

    res.json({
      success: true,
      data: subscription,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Create subscription (Purchase package)
// @route   POST /api/subscriptions
// @access  Private
export const createSubscription = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const { packageId } = req.body;

    const packageData = await ExpertPackage.findById(packageId);
    if (!packageData || !packageData.isActive) {
      res.status(404).json({
        success: false,
        message: 'Package not found or inactive',
      });
      return;
    }

    // Check if user already has an active subscription with this expert
    const existingSubscription = await Subscription.findOne({
      user: req.user._id,
      expert: packageData.expert,
      isActive: true,
      endDate: { $gt: new Date() },
    });

    if (existingSubscription) {
      res.status(400).json({
        success: false,
        message: 'You already have an active subscription with this expert. Please wait for it to expire or renew it.',
      });
      return;
    }

    // Calculate end date based on package duration
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + packageData.duration);

    const subscription = await Subscription.create({
      package: packageId,
      user: req.user._id,
      expert: packageData.expert,
      startDate,
      endDate,
      paymentStatus: 'completed', // For now, button click = payment done
      paymentDate: new Date(),
    });

    const populatedSubscription = await Subscription.findById(subscription._id)
      .populate('package')
      .populate('expert', 'name email avatar organizationName')
      .populate('user', 'name email avatar');

    res.status(201).json({
      success: true,
      message: 'Subscription created successfully',
      data: populatedSubscription,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Renew subscription
// @route   POST /api/subscriptions/:id/renew
// @access  Private
export const renewSubscription = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const subscription = await Subscription.findById(req.params.id)
      .populate('package');

    if (!subscription) {
      res.status(404).json({
        success: false,
        message: 'Subscription not found',
      });
      return;
    }

    // Check if user owns this subscription
    if (subscription.user.toString() !== req.user._id.toString()) {
      res.status(403).json({
        success: false,
        message: 'Not authorized to renew this subscription',
      });
      return;
    }

    const packageData = subscription.package as any;

    // Calculate new end date
    const currentEndDate = new Date(subscription.endDate);
    const newEndDate = new Date(currentEndDate);
    newEndDate.setDate(newEndDate.getDate() + packageData.duration);

    subscription.endDate = newEndDate;
    subscription.isActive = true;
    subscription.paymentStatus = 'completed';
    subscription.paymentDate = new Date();
    await subscription.save();

    const populatedSubscription = await Subscription.findById(subscription._id)
      .populate('package')
      .populate('expert', 'name email avatar organizationName')
      .populate('user', 'name email avatar');

    res.json({
      success: true,
      message: 'Subscription renewed successfully',
      data: populatedSubscription,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Check if subscription is active
// @route   GET /api/subscriptions/check/:packageId
// @access  Private
export const checkSubscription = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const packageData = await ExpertPackage.findById(req.params.packageId);
    if (!packageData) {
      res.status(404).json({
        success: false,
        message: 'Package not found',
      });
      return;
    }

    const subscription = await Subscription.findOne({
      user: req.user._id,
      expert: packageData.expert,
      isActive: true,
      endDate: { $gt: new Date() },
    })
      .populate('package');

    res.json({
      success: true,
      data: {
        hasActiveSubscription: !!subscription,
        subscription: subscription || null,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};


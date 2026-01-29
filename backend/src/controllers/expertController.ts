import { Request, Response } from 'express';
import Subscription from '../models/Subscription.js';
import ChatMessage from '../models/ChatMessage.js';
import ExpertPackage from '../models/ExpertPackage.js';
import { AuthRequest } from '../middleware/auth.js';

// @desc    Get expert's subscribers with unread message counts
// @route   GET /api/expert/subscribers
// @access  Private (Expert)
export const getExpertSubscribers = async (req: AuthRequest, res: Response): Promise<void> => {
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
        message: 'Only experts can view their subscribers',
      });
      return;
    }

    // Get all active subscriptions for this expert
    const subscriptions = await Subscription.find({
      expert: req.user._id,
      paymentStatus: 'completed',
    })
      .populate('user', 'name email avatar organizationName')
      .populate('package', 'title')
      .sort({ createdAt: -1 });

    // Get unread message counts for each subscription
    const subscribersWithCounts = await Promise.all(
      subscriptions.map(async (subscription) => {
        const unreadCount = await ChatMessage.countDocuments({
          subscription: subscription._id,
          receiver: req.user._id,
          isRead: false,
        });

        // Get last message
        const lastMessage = await ChatMessage.findOne({
          subscription: subscription._id,
        })
          .sort({ createdAt: -1 })
          .populate('sender', 'name');

        return {
          subscription: subscription,
          unreadCount,
          lastMessage: lastMessage || null,
        };
      })
    );

    res.json({
      success: true,
      data: subscribersWithCounts,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get expert's packages
// @route   GET /api/expert/packages
// @access  Private (Expert)
export const getExpertPackages = async (req: AuthRequest, res: Response): Promise<void> => {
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
        message: 'Only experts can view their packages',
      });
      return;
    }

    const packages = await ExpertPackage.find({
      expert: req.user._id,
      isActive: true,
    })
      .populate('expert', 'name email avatar organizationName')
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

// @desc    Get expert dashboard stats
// @route   GET /api/expert/stats
// @access  Private (Expert)
export const getExpertStats = async (req: AuthRequest, res: Response): Promise<void> => {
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
        message: 'Only experts can view their stats',
      });
      return;
    }

    // Get all packages (including inactive for count)
    const allPackages = await ExpertPackage.find({ expert: req.user._id });
    const totalPackages = allPackages.length;
    const activePackages = allPackages.filter((pkg) => pkg.isActive).length;

    // Calculate average rating
    let totalRating = 0;
    let ratingsCount = 0;
    allPackages.forEach((pkg) => {
      if (pkg.averageRating && pkg.totalRatings) {
        totalRating += pkg.averageRating * pkg.totalRatings;
        ratingsCount += pkg.totalRatings;
      }
    });
    const averageRating = ratingsCount > 0 ? totalRating / ratingsCount : 0;

    // Get all subscriptions
    const allSubscriptions = await Subscription.find({
      expert: req.user._id,
      paymentStatus: 'completed',
    })
      .populate('user', 'name email organizationName')
      .populate('package', 'title price')
      .sort({ createdAt: -1 });

    const totalSubscribers = allSubscriptions.length;
    const now = new Date();
    const activeSubscribers = allSubscriptions.filter(
      (sub) => sub.isActive && new Date(sub.endDate) > now
    ).length;

    // Calculate total earnings from package prices
    const totalEarnings = allSubscriptions.reduce((sum, sub: any) => {
      const packageData = sub.package;
      const price = typeof packageData === 'object' && packageData?.price ? packageData.price : 0;
      return sum + price;
    }, 0);

    // Recent subscriptions (last 10)
    const recentSubscriptions = allSubscriptions.slice(0, 10);

    res.json({
      success: true,
      data: {
        totalEarnings,
        totalPackages,
        activePackages,
        totalSubscribers,
        activeSubscribers,
        averageRating,
        recentSubscriptions,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

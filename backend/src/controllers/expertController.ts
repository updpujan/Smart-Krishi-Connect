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


import { Request, Response } from 'express';
import ChatMessage from '../models/ChatMessage.js';
import Subscription from '../models/Subscription.js';
import { AuthRequest } from '../middleware/auth.js';
import { chatUpload } from '../config/upload.js';
import path from 'path';

// @desc    Get chat messages for a subscription
// @route   GET /api/chat/:subscriptionId
// @access  Private
export const getChatMessages = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const subscription = await Subscription.findById(req.params.subscriptionId);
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
        message: 'Not authorized to view these messages',
      });
      return;
    }

    const messages = await ChatMessage.find({ subscription: req.params.subscriptionId })
      .populate('sender', 'name email avatar organizationName')
      .populate('receiver', 'name email avatar organizationName')
      .sort({ createdAt: 1 });

    res.json({
      success: true,
      data: messages,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Mark messages as read
// @route   PUT /api/chat/:subscriptionId/read
// @access  Private
export const markMessagesAsRead = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const subscription = await Subscription.findById(req.params.subscriptionId);
    if (!subscription) {
      res.status(404).json({
        success: false,
        message: 'Subscription not found',
      });
      return;
    }

    // Mark all unread messages sent to current user as read
    await ChatMessage.updateMany(
      {
        subscription: req.params.subscriptionId,
        receiver: req.user._id,
        isRead: false,
      },
      {
        isRead: true,
        readAt: new Date(),
      }
    );

    res.json({
      success: true,
      message: 'Messages marked as read',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Upload file for chat
// @route   POST /api/chat/upload
// @access  Private
export const uploadChatFile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    if (!req.file) {
      res.status(400).json({
        success: false,
        message: 'No file uploaded',
      });
      return;
    }

    // Construct file URL - use the base URL or relative path
    const baseUrl = process.env.BASE_URL || '';
    const fileUrl = `${baseUrl}/uploads/${req.file.filename}`;
    const fileType = req.file.mimetype.startsWith('image/') ? 'image' :
                     req.file.mimetype.startsWith('video/') ? 'video' : 'file';

    res.json({
      success: true,
      data: {
        fileUrl,
        fileName: req.file.originalname,
        fileType,
        fileSize: req.file.size,
        messageType: fileType,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};


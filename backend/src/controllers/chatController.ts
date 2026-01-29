import { Request, Response } from 'express';
import ChatMessage from '../models/ChatMessage.js';
import Subscription from '../models/Subscription.js';
import Conversation from '../models/Conversation.js';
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

// @desc    Start or get existing conversation
// @route   POST /api/chat/conversation
// @access  Private
export const startConversation = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const { recipientId } = req.body;

    // Check if conversation already exists
    let conversation = await Conversation.findOne({
      participants: { $all: [req.user._id, recipientId] }
    });

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [req.user._id, recipientId],
        createdAt: new Date(),
        updatedAt: new Date()
      });
    }

    const populatedConversation = await Conversation.findById(conversation._id)
      .populate('participants', 'name email avatar organizationName role');

    res.json({ success: true, data: populatedConversation });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get user conversations
// @route   GET /api/chat/conversations
// @access  Private
export const getConversations = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const conversations = await Conversation.find({
      participants: req.user._id
    })
      .populate('participants', 'name email avatar organizationName role')
      .sort({ updatedAt: -1 });

    res.json({ success: true, data: conversations });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get messages for a conversation
// @route   GET /api/chat/conversation/:conversationId/messages
// @access  Private
export const getConversationMessages = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const conversation = await Conversation.findById(req.params.conversationId);
    if (!conversation) {
      res.status(404).json({ success: false, message: 'Conversation not found' });
      return;
    }

    // Check if user is participant
    if (!conversation.participants.some(p => p.toString() === req.user!._id.toString())) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const messages = await ChatMessage.find({ conversation: req.params.conversationId })
      .populate('sender', 'name email avatar organizationName')
      .sort({ createdAt: 1 });

    res.json({ success: true, data: messages });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};
// @desc    Send message in conversation
// @route   POST /api/chat/conversation/:conversationId/messages
// @access  Private
export const sendMessage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const { message } = req.body;
    const conversationId = req.params.conversationId;

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      res.status(404).json({ success: false, message: 'Conversation not found' });
      return;
    }

    // Check participation
    if (!conversation.participants.some(p => p.toString() === req.user!._id.toString())) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const recipientId = conversation.participants.find(p => p.toString() !== req.user!._id.toString());

    if (!recipientId) {
      res.status(400).json({ success: false, message: 'Recipient not found' });
      return;
    }

    const newMessage = await ChatMessage.create({
      conversation: conversationId,
      sender: req.user._id,
      receiver: recipientId,
      message,
      messageType: 'text',
      isRead: false
    });

    // Update conversation
    conversation.lastMessage = message;
    conversation.lastMessageSender = req.user._id;
    conversation.lastMessageAt = new Date();
    await conversation.save();

    const populatedMessage = await ChatMessage.findById(newMessage._id)
      .populate('sender', 'name email avatar organizationName');

    res.json({ success: true, data: populatedMessage });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

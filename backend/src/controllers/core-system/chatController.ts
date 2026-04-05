import { Request, Response } from 'express';
import ChatMessage from '../../models/core-system/ChatMessage.js';
import Subscription from '../../models/consultant/Subscription.js';
import Booking from '../../models/consultant/Booking.js';
import Conversation from '../../models/core-system/Conversation.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';
import { chatUpload } from '../../config/upload.js';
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
    const fileUrl = `${baseUrl}/uploads/chat/${req.file.filename}`;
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

// @desc    Get chat messages by booking
// @route   GET /api/chat/booking/:bookingId
// @access  Private
export const getChatMessagesByBooking = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const booking = await Booking.findById(req.params.bookingId);
    if (!booking) {
      res.status(404).json({ success: false, message: 'Booking not found' });
      return;
    }

    // Check if user is part of this booking
    if (booking.user.toString() !== req.user._id.toString() &&
      booking.expert.toString() !== req.user._id.toString()) {
      res.status(403).json({ success: false, message: 'Not authorized to view these messages' });
      return;
    }

    const messages = await ChatMessage.find({ booking: req.params.bookingId })
      .populate('sender', 'name email avatar organizationName')
      .populate('receiver', 'name email avatar organizationName')
      .sort({ createdAt: 1 });

    res.json({
      success: true,
      data: messages,
      chatExpiresAt: booking.chatExpiresAt,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Send message in booking chat
// @route   POST /api/chat/booking/:bookingId
// @access  Private
export const sendBookingMessage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const booking = await Booking.findById(req.params.bookingId);
    if (!booking) {
      res.status(404).json({ success: false, message: 'Booking not found' });
      return;
    }

    // Check if user is part of this booking
    if (booking.user.toString() !== req.user._id.toString() &&
      booking.expert.toString() !== req.user._id.toString()) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    // Check chat expiry
    if (booking.chatExpiresAt && new Date() > new Date(booking.chatExpiresAt)) {
      res.status(403).json({ success: false, message: 'Chat has expired for this booking' });
      return;
    }

    const { message, messageType, imageUrl, fileUrl, fileName, fileType, fileSize } = req.body;

    const receiverId = booking.user.toString() === req.user._id.toString()
      ? booking.expert
      : booking.user;

    const newMessage = await ChatMessage.create({
      booking: booking._id,
      sender: req.user._id,
      receiver: receiverId,
      message,
      messageType: messageType || 'text',
      imageUrl,
      fileUrl,
      fileName,
      fileType,
      fileSize,
      isRead: false,
    });

    const populatedMessage = await ChatMessage.findById(newMessage._id)
      .populate('sender', 'name email avatar organizationName')
      .populate('receiver', 'name email avatar organizationName');

    res.json({ success: true, data: populatedMessage });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Mark booking messages as read
// @route   PUT /api/chat/booking/:bookingId/read
// @access  Private
export const markBookingMessagesAsRead = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const booking = await Booking.findById(req.params.bookingId);
    if (!booking) {
      res.status(404).json({ success: false, message: 'Booking not found' });
      return;
    }

    await ChatMessage.updateMany(
      {
        booking: req.params.bookingId,
        receiver: req.user._id,
        isRead: false,
      },
      {
        isRead: true,
        readAt: new Date(),
      }
    );

    res.json({ success: true, message: 'Messages marked as read' });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Hide a booking chat from the current user
// @route   PUT /api/chat/booking/:bookingId/hide
// @access  Private
export const hideBookingChat = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const booking = await Booking.findById(req.params.bookingId);
    if (!booking) {
      res.status(404).json({ success: false, message: 'Booking not found' });
      return;
    }

    // Add user to hiddenFromUser array if not already present
    if (!booking.hiddenFromUser) {
      booking.hiddenFromUser = [];
    }

    if (!booking.hiddenFromUser.includes(req.user._id)) {
      booking.hiddenFromUser.push(req.user._id);
      await booking.save();
    }

    res.json({ success: true, message: 'Chat hidden successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Delete an entire conversation and all its messages
// @route   DELETE /api/chat/conversations/:conversationId
// @access  Private (any participant)
export const deleteConversation = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const { conversationId } = req.params;

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      res.status(404).json({ success: false, message: 'Conversation not found' });
      return;
    }

    // Check if user is a participant
    if (!conversation.participants.some(p => p.toString() === req.user!._id.toString())) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    // Delete all messages in this conversation
    await ChatMessage.deleteMany({ conversation: conversationId });

    // Delete the conversation itself
    await Conversation.findByIdAndDelete(conversationId);

    res.json({ success: true, message: 'Conversation deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Delete a conversation message
// @route   DELETE /api/chat/conversations/:conversationId/messages/:messageId
// @access  Private
export const deleteConversationMessage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const { conversationId, messageId } = req.params;

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      res.status(404).json({ success: false, message: 'Conversation not found' });
      return;
    }

    // Check if user is participant
    if (!conversation.participants.some(p => p.toString() === req.user!._id.toString())) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const message = await ChatMessage.findById(messageId);
    if (!message) {
      res.status(404).json({ success: false, message: 'Message not found' });
      return;
    }

    // Any conversation participant can delete any message in the conversation
    await ChatMessage.findByIdAndDelete(messageId);

    // Update conversation's lastMessage if the deleted message was the last one
    const latestMessage = await ChatMessage.findOne({ conversation: conversationId })
      .sort({ createdAt: -1 });

    if (latestMessage) {
      conversation.lastMessage = latestMessage.message;
      conversation.lastMessageSender = latestMessage.sender;
      conversation.lastMessageAt = latestMessage.createdAt;
    } else {
      conversation.lastMessage = undefined;
      conversation.lastMessageSender = undefined;
      conversation.lastMessageAt = undefined;
    }
    await conversation.save();

    res.json({ success: true, message: 'Message deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

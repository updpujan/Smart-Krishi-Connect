import express, { Router } from 'express';
import { protect } from '../../middleware/core-system/auth.js';
import {
  getChatMessages,
  markMessagesAsRead,
  uploadChatFile,
  startConversation,
  getConversations,
  getConversationMessages,
  sendMessage,
  deleteConversation,
  deleteConversationMessage,
  getChatMessagesByBooking,
  sendBookingMessage,
  markBookingMessagesAsRead,
  hideBookingChat,
} from '../../controllers/core-system/chatController.js';
import { chatUpload } from '../../config/upload.js';

const router: Router = express.Router();

// Conversation-based routes (for vendors/marketplace)
router.post('/conversations', protect, startConversation);
router.get('/conversations', protect, getConversations);
router.get('/conversations/:conversationId/messages', protect, getConversationMessages);
router.post('/conversations/:conversationId/messages', protect, sendMessage);
router.delete('/conversations/:conversationId', protect, deleteConversation);
router.delete('/conversations/:conversationId/messages/:messageId', protect, deleteConversationMessage);

// Subscription-based routes (legacy/experts)
router.get('/subscription/:subscriptionId', protect, getChatMessages);
router.put('/subscription/:subscriptionId/read', protect, markMessagesAsRead);

// Booking-based routes (new consultant chat)
router.get('/booking/:bookingId', protect, getChatMessagesByBooking);
router.post('/booking/:bookingId', protect, sendBookingMessage);
router.put('/booking/:bookingId/read', protect, markBookingMessagesAsRead);
router.put('/booking/:bookingId/hide', protect, hideBookingChat);

// File upload
router.post('/upload', protect, chatUpload.single('file'), uploadChatFile);

export default router;

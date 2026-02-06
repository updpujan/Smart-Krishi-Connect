import express, { Router } from 'express';
import {
  getChatMessages,
  markMessagesAsRead,
  uploadChatFile,
  startConversation,
  getConversations,
  getConversationMessages,
  sendMessage,
} from '../controllers/chatController.js';
import { protect } from '../middleware/auth.js';
import { chatUpload } from '../config/upload.js';

const router: Router = express.Router();

// File upload (static route)
router.post('/upload', protect, chatUpload.single('file'), uploadChatFile);

// General Conversation-based (Vendor/Market) - MUST be before dynamic routes
router.post('/conversation', protect, startConversation);
router.get('/conversations', protect, getConversations);
router.get('/conversation/:conversationId/messages', protect, getConversationMessages);
router.post('/conversation/:conversationId/messages', protect, sendMessage);

// Subscription-based (legacy/expert) - dynamic routes AFTER static routes
router.get('/:subscriptionId', protect, getChatMessages);
router.put('/:subscriptionId/read', protect, markMessagesAsRead);

export default router;



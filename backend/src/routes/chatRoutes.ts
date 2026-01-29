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

// Subscription-based (legacy/expert)
router.get('/:subscriptionId', protect, getChatMessages);
router.put('/:subscriptionId/read', protect, markMessagesAsRead);
router.post('/upload', protect, chatUpload.single('file'), uploadChatFile);

// General Conversation-based (Vendor/Market)
router.post('/conversation', protect, startConversation);
router.get('/conversations', protect, getConversations);
router.get('/conversation/:conversationId/messages', protect, getConversationMessages);
router.post('/conversation/:conversationId/messages', protect, sendMessage);

export default router;


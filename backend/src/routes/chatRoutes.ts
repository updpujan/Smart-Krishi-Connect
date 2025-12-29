import express from 'express';
import {
  getChatMessages,
  markMessagesAsRead,
  uploadChatFile,
} from '../controllers/chatController.js';
import { protect } from '../middleware/auth.js';
import { chatUpload } from '../config/upload.js';

const router = express.Router();

router.get('/:subscriptionId', protect, getChatMessages);
router.put('/:subscriptionId/read', protect, markMessagesAsRead);
router.post('/upload', protect, chatUpload.single('file'), uploadChatFile);

export default router;


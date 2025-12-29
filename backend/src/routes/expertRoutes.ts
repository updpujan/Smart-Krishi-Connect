import express from 'express';
import {
  getExpertSubscribers,
  getExpertPackages,
} from '../controllers/expertController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/subscribers', protect, getExpertSubscribers);
router.get('/packages', protect, getExpertPackages);

export default router;


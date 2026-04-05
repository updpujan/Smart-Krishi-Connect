import express, { Router } from 'express';
import {
  getExpertSubscribers,
  getExpertPackages,
  getExpertStats,
} from '../../controllers/consultant/expertController.js';
import { protect } from '../../middleware/core-system/auth.js';

const router: Router = express.Router();

router.get('/stats', protect, getExpertStats);
router.get('/subscribers', protect, getExpertSubscribers);
router.get('/packages', protect, getExpertPackages);

export default router;

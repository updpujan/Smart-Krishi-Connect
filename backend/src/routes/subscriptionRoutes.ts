import express, { Router } from 'express';
import {
  getMySubscriptions,
  getExpertSubscriptions,
  getSubscription,
  createSubscription,
  renewSubscription,
  checkSubscription,
} from '../controllers/subscriptionController.js';
import { protect } from '../middleware/auth.js';

const router: Router = express.Router();

router.get('/', protect, getMySubscriptions);
router.get('/expert', protect, getExpertSubscriptions);
router.get('/check/:packageId', protect, checkSubscription);
router.get('/:id', protect, getSubscription);
router.post('/', protect, createSubscription);
router.post('/:id/renew', protect, renewSubscription);

export default router;

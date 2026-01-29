import express from 'express';
import { getDashboardStats } from '../controllers/vendorController.js';
import { protect } from '../middleware/auth.js';

const router: express.Router = express.Router();

router.get('/stats', protect, getDashboardStats);

export default router;

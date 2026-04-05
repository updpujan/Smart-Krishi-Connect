import express from 'express';
import { getDashboardStats } from '../../controllers/marketplace/vendorController.js';
import { protect } from '../../middleware/core-system/auth.js';

const router: express.Router = express.Router();

router.get('/stats', protect, getDashboardStats);

export default router;

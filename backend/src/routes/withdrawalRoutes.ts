import express, { Router } from 'express';
import { protect, admin } from '../middleware/auth.js';
import {
    createWithdrawalRequest,
    getMyWithdrawalRequests,
    getAllWithdrawalRequests,
    updateWithdrawalStatus,
    cancelWithdrawalRequest,
} from '../controllers/withdrawalController.js';

const router: Router = express.Router();

// Consultant routes
router.post('/', protect, createWithdrawalRequest);
router.get('/my', protect, getMyWithdrawalRequests);
router.put('/:id/cancel', protect, cancelWithdrawalRequest);

// Admin routes
router.get('/', protect, admin, getAllWithdrawalRequests);
router.put('/:id', protect, admin, updateWithdrawalStatus);

export default router;

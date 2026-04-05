import express, { Router } from 'express';
import {
    initiateProductPayment,
    initiateSubscriptionPayment,
    verifyPayment,
    getAllPayments,
    getPaymentDetails,
    getMyPayments,
} from '../../controllers/core-system/paymentController.js';
import { protect, admin } from '../../middleware/core-system/auth.js';

const router: Router = express.Router();

// Initiate payments (requires auth)
router.post('/initiate-product', protect, initiateProductPayment);
router.post('/initiate-subscription', protect, initiateSubscriptionPayment);

// Verify payment callback (public - called by Khalti redirect)
router.get('/verify', verifyPayment);

// Get user's payments
router.get('/my-payments', protect, getMyPayments);

// Admin: Get all payments
router.get('/', protect, admin, getAllPayments);
router.get('/:id', protect, admin, getPaymentDetails);

export default router;

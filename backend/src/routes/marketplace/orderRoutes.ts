import express, { Router } from 'express';
import {
    createOrder,
    getMyOrders,
    getSellerOrders,
    getOrderById,
    updateOrderStatus,
    confirmCashReceived,
    getAllOrders,
} from '../../controllers/marketplace/orderController.js';
import { protect } from '../../middleware/core-system/auth.js';

const router: Router = express.Router();

router.post('/', protect, createOrder);
router.get('/my-orders', protect, getMyOrders); // Buyer history
router.get('/seller', protect, getSellerOrders); // Seller dashboard
router.get('/admin/all', protect, getAllOrders); // Admin
router.get('/:id', protect, getOrderById);
router.put('/:id/status', protect, updateOrderStatus);
router.put('/:id/confirm-cash', protect, confirmCashReceived);

export default router;

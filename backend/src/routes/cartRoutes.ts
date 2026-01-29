import express, { Router } from 'express';
import {
    addToCart,
    getCart,
    removeFromCart,
    updateCartItem,
    clearCart
} from '../controllers/cartController.js';
import { protect } from '../middleware/auth.js';

const router: Router = express.Router();

router.get('/', protect, getCart);
router.post('/', protect, addToCart);
router.put('/:productId', protect, updateCartItem);
router.delete('/:productId', protect, removeFromCart);
router.delete('/', protect, clearCart);

export default router;

import express from 'express';
import {
    getUserBookings,
    getBookingDetails,
} from '../controllers/bookingController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/my', protect, getUserBookings);
router.get('/:id', protect, getBookingDetails);

export default router;

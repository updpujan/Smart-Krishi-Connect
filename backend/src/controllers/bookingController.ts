import { Response } from 'express';
import Booking from '../models/Booking.js';
import { AuthRequest } from '../middleware/auth.js';

// @desc    Get user's bookings (meetings)
// @route   GET /api/bookings/my
// @access  Private
export const getUserBookings = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const bookings = await Booking.find({ user: req.user._id })
            .populate('expert', 'name email avatar organizationName')
            .populate('package', 'title duration price image')
            .sort({ selectedDate: -1 });

        res.json({
            success: true,
            data: bookings,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get single booking details
// @route   GET /api/bookings/:id
// @access  Private
export const getBookingDetails = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const booking = await Booking.findById(req.params.id)
            .populate('user', 'name email avatar')
            .populate('expert', 'name email avatar organizationName')
            .populate('package', 'title duration price image');

        if (!booking) {
            res.status(404).json({ success: false, message: 'Booking not found' });
            return;
        }

        // Only the user or expert can view
        if (booking.user._id?.toString() !== req.user._id.toString() &&
            booking.expert._id?.toString() !== req.user._id.toString()) {
            res.status(403).json({ success: false, message: 'Not authorized' });
            return;
        }

        res.json({
            success: true,
            data: booking,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

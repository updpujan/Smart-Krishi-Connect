import { Request, Response } from 'express';
import ExpertAvailability from '../models/ExpertAvailability.js';
import Booking from '../models/Booking.js';
import { AuthRequest } from '../middleware/auth.js';

// @desc    Set/Update expert availability
// @route   POST /api/availability
// @access  Private (Expert)
export const setAvailability = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user || !req.user.roles.includes('expert')) {
            res.status(403).json({ success: false, message: 'Only experts can set availability' });
            return;
        }

        const { dateFrom, dateTo, slots } = req.body;

        if (!dateFrom || !dateTo || !slots || !Array.isArray(slots)) {
            res.status(400).json({ success: false, message: 'dateFrom, dateTo, and slots are required' });
            return;
        }

        // Upsert: remove old availability and create new
        await ExpertAvailability.deleteMany({ expert: req.user._id });

        const availability = await ExpertAvailability.create({
            expert: req.user._id,
            dateFrom: new Date(dateFrom),
            dateTo: new Date(dateTo),
            slots,
        });

        res.json({
            success: true,
            message: 'Availability updated successfully',
            data: availability,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get my availability (expert)
// @route   GET /api/availability/my
// @access  Private
export const getMyAvailability = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const availability = await ExpertAvailability.findOne({ expert: req.user._id });

        res.json({
            success: true,
            data: availability || null,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get expert availability (public)
// @route   GET /api/availability/:expertId
// @access  Public
export const getExpertAvailability = async (req: Request, res: Response): Promise<void> => {
    try {
        const availability = await ExpertAvailability.findOne({ expert: req.params.expertId });

        res.json({
            success: true,
            data: availability || null,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get expert availability with booking status for a specific date
// @route   GET /api/availability/:expertId/slots?date=YYYY-MM-DD
// @access  Public
export const getExpertAvailabilityWithBookings = async (req: Request, res: Response): Promise<void> => {
    try {
        const { expertId } = req.params;
        const { date } = req.query;

        if (!date) {
            res.status(400).json({ success: false, message: 'date query param is required (YYYY-MM-DD)' });
            return;
        }

        const selectedDate = new Date(date as string);
        const dayOfWeek = selectedDate.getDay(); // 0=Sunday

        // Get expert availability
        const availability = await ExpertAvailability.findOne({
            expert: expertId,
            dateFrom: { $lte: selectedDate },
            dateTo: { $gte: selectedDate },
        });

        if (!availability) {
            res.json({
                success: true,
                data: {
                    available: false,
                    slots: [],
                    message: 'Expert is not available on this date',
                },
            });
            return;
        }

        // Find the day slot for the selected day
        const daySlot = availability.slots.find(s => s.dayOfWeek === dayOfWeek);

        if (!daySlot || daySlot.timeRanges.length === 0) {
            res.json({
                success: true,
                data: {
                    available: false,
                    slots: [],
                    message: 'No time slots available for this day',
                },
            });
            return;
        }

        // Get bookings for this expert on this date
        const startOfDay = new Date(selectedDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(selectedDate);
        endOfDay.setHours(23, 59, 59, 999);

        const bookings = await Booking.find({
            expert: expertId,
            selectedDate: { $gte: startOfDay, $lte: endOfDay },
            status: { $ne: 'cancelled' },
        });

        // Mark each time range as available or booked
        const slotsWithStatus = daySlot.timeRanges.map(tr => {
            const isBooked = bookings.some(
                b => b.startTime === tr.startTime && b.endTime === tr.endTime
            );
            return {
                startTime: tr.startTime,
                endTime: tr.endTime,
                status: isBooked ? 'booked' : 'available',
            };
        });

        res.json({
            success: true,
            data: {
                available: true,
                date: date,
                dayOfWeek,
                slots: slotsWithStatus,
                dateFrom: availability.dateFrom,
                dateTo: availability.dateTo,
            },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get expert bookings (for the expert's dashboard table)
// @route   GET /api/availability/my/bookings
// @access  Private (Expert)
export const getMyBookings = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const bookings = await Booking.find({ expert: req.user._id })
            .populate('user', 'name email avatar')
            .populate('package', 'title duration price')
            .sort({ selectedDate: 1, startTime: 1 });

        res.json({
            success: true,
            data: bookings,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

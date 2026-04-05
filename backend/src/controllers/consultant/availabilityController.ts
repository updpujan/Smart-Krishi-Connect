import { Response } from 'express';
import ExpertAvailability from '../../models/consultant/ExpertAvailability.js';
import Booking from '../../models/consultant/Booking.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';

// @desc    Set expert availability
// @route   POST /api/availability
// @access  Private (Expert only)
export const setAvailability = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        if (!req.user.roles?.includes('expert')) {
            res.status(403).json({ success: false, message: 'Only experts can set availability' });
            return;
        }

        const { mode, slots, dateSlots } = req.body;

        if (!mode || !['weekly', 'specific_date'].includes(mode)) {
            res.status(400).json({ success: false, message: 'Invalid mode. Must be "weekly" or "specific_date"' });
            return;
        }

        // Upsert: create or update availability for this expert
        const updateData: any = { expert: req.user._id, mode };

        if (mode === 'weekly') {
            if (!slots || !Array.isArray(slots)) {
                res.status(400).json({ success: false, message: 'Weekly mode requires slots array' });
                return;
            }
            updateData.slots = slots;
            updateData.dateSlots = []; // clear date slots
        } else {
            if (!dateSlots || !Array.isArray(dateSlots)) {
                res.status(400).json({ success: false, message: 'Specific date mode requires dateSlots array' });
                return;
            }
            updateData.dateSlots = dateSlots;
            updateData.slots = []; // clear weekly slots
        }

        const availability = await ExpertAvailability.findOneAndUpdate(
            { expert: req.user._id },
            updateData,
            { upsert: true, new: true, runValidators: true }
        );

        res.json({
            success: true,
            data: availability,
            message: 'Availability updated successfully',
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get my availability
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
            data: availability,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get expert's availability (public)
// @route   GET /api/availability/:expertId
// @access  Public
export const getExpertAvailability = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const availability = await ExpertAvailability.findOne({ expert: req.params.expertId });

        res.json({
            success: true,
            data: availability,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// Helper to parse time string "HH:MM" to minutes since midnight
const timeToMinutes = (time: string): number => {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
};

// Helper to format a Date as local "YYYY-MM-DD" (avoids UTC timezone shift from toISOString)
const toLocalDateStr = (d: Date): string => {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// @desc    Get expert availability with bookings (available slots only)
// @route   GET /api/availability/:expertId/slots
// @access  Public
export const getExpertAvailabilityWithBookings = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { expertId } = req.params;
        const { durationHours } = req.query; // optional filter by package duration

        const availability = await ExpertAvailability.findOne({ expert: expertId });
        if (!availability) {
            res.json({ success: true, data: { mode: null, availableSlots: [] } });
            return;
        }

        // Get all future confirmed bookings for this expert
        const now = new Date();
        const bookings = await Booking.find({
            expert: expertId,
            selectedDate: { $gte: now },
            status: { $ne: 'cancelled' },
        });

        // Build a set of booked slots: "YYYY-MM-DD|startTime"
        const bookedSlots = new Set<string>();
        bookings.forEach(b => {
            const dateStr = toLocalDateStr(new Date(b.selectedDate));
            bookedSlots.add(`${dateStr}|${b.startTime}`);
        });

        const duration = durationHours ? Number(durationHours) : null;
        const durationMins = duration ? duration * 60 : null;

        const availableSlots: Array<{
            date: string;
            day: string;
            dayOfWeek: number;
            timeRanges: Array<{ startTime: string; endTime: string }>;
        }> = [];

        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

        if (availability.mode === 'weekly') {
            // Generate available slots for the next 30 days
            for (let i = 0; i < 30; i++) {
                const date = new Date();
                date.setDate(date.getDate() + i);
                date.setHours(0, 0, 0, 0);
                const dateStr = toLocalDateStr(date);
                const dayOfWeek = date.getDay();

                const daySlot = availability.slots.find(s => s.dayOfWeek === dayOfWeek);
                if (!daySlot || daySlot.timeRanges.length === 0) continue;

                const availableTimeRanges = daySlot.timeRanges.filter(tr => {
                    // Check if this slot is booked
                    if (bookedSlots.has(`${dateStr}|${tr.startTime}`)) return false;
                    // Check if it fits the requested duration
                    if (durationMins) {
                        const slotMins = timeToMinutes(tr.endTime) - timeToMinutes(tr.startTime);
                        if (slotMins < durationMins) return false;
                    }
                    return true;
                });

                if (availableTimeRanges.length > 0) {
                    availableSlots.push({
                        date: dateStr,
                        day: dayNames[dayOfWeek],
                        dayOfWeek,
                        timeRanges: availableTimeRanges,
                    });
                }
            }
        } else {
            // specific_date mode
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            for (const ds of availability.dateSlots) {
                const slotDate = new Date(ds.date);
                if (slotDate < today) continue; // skip past dates

                const dateStr = toLocalDateStr(slotDate);
                const dayOfWeek = slotDate.getDay();

                const availableTimeRanges = ds.timeRanges.filter(tr => {
                    if (bookedSlots.has(`${dateStr}|${tr.startTime}`)) return false;
                    if (durationMins) {
                        const slotMins = timeToMinutes(tr.endTime) - timeToMinutes(tr.startTime);
                        if (slotMins < durationMins) return false;
                    }
                    return true;
                });

                if (availableTimeRanges.length > 0) {
                    availableSlots.push({
                        date: dateStr,
                        day: dayNames[dayOfWeek],
                        dayOfWeek,
                        timeRanges: availableTimeRanges,
                    });
                }
            }

            // Sort by date
            availableSlots.sort((a, b) => a.date.localeCompare(b.date));
        }

        res.json({
            success: true,
            data: {
                mode: availability.mode,
                availableSlots,
            },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get expert's bookings
// @route   GET /api/availability/my/bookings
// @access  Private
export const getMyBookings = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const bookings = await Booking.find({
            expert: req.user._id,
            status: { $ne: 'cancelled' },
        })
            .populate('user', 'name email avatar')
            .populate('package', 'title duration price')
            .sort({ selectedDate: 1 });

        res.json({
            success: true,
            data: bookings,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get duration options based on availability slots
// @route   GET /api/availability/duration-options
// @access  Private (Expert only)
export const getDurationOptions = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const availability = await ExpertAvailability.findOne({ expert: req.user._id });
        if (!availability) {
            res.json({
                success: true,
                data: [],
                message: 'No availability set. Please set up your availability first.',
            });
            return;
        }

        // Collect all unique slot durations
        const durations = new Set<number>();

        const processTimeRanges = (timeRanges: { startTime: string; endTime: string }[]) => {
            timeRanges.forEach(tr => {
                const mins = timeToMinutes(tr.endTime) - timeToMinutes(tr.startTime);
                if (mins > 0) {
                    // Add all possible whole-hour durations up to the slot length
                    for (let h = 1; h * 60 <= mins; h++) {
                        durations.add(h);
                    }
                }
            });
        };

        if (availability.mode === 'weekly') {
            availability.slots.forEach(slot => processTimeRanges(slot.timeRanges));
        } else {
            availability.dateSlots.forEach(ds => processTimeRanges(ds.timeRanges));
        }

        const sortedDurations = Array.from(durations).sort((a, b) => a - b);

        res.json({
            success: true,
            data: sortedDurations, // e.g., [1, 2, 3] meaning 1 hour, 2 hours, 3 hours
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

import { Response } from 'express';
import Booking from '../../models/consultant/Booking.js';
import ChatMessage from '../../models/core-system/ChatMessage.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';
import { createZoomMeeting } from '../../utils/zoomService.js';

const getBookingDateOnly = (booking: any): Date | null => {
    if (!booking?.selectedDate) return null;

    const dateOnly = new Date(booking.selectedDate);
    if (Number.isNaN(dateOnly.getTime())) return null;

    dateOnly.setHours(0, 0, 0, 0);
    return dateOnly;
};

const getBookingEndDateTime = (booking: any): Date | null => {
    if (!booking?.selectedDate || !booking?.endTime) return null;

    const endDateTime = new Date(booking.selectedDate);
    if (Number.isNaN(endDateTime.getTime())) return null;

    const [hours, minutes] = booking.endTime.split(':').map(Number);
    endDateTime.setHours(hours || 0, minutes || 0, 0, 0);
    return endDateTime;
};

const getFallbackChatExpiresAt = (booking: any): Date | null => {
    const endDateTime = getBookingEndDateTime(booking);
    if (!endDateTime) return null;

    const chatExpiresAt = new Date(endDateTime);
    chatExpiresAt.setDate(chatExpiresAt.getDate() + 1);
    return chatExpiresAt;
};

const shouldMarkBookingAsMissed = (booking: any, now: Date): boolean => {
    if (!booking) return false;
    if (booking.status === 'cancelled') return false;
    if (booking.meetingStatus === 'ongoing' || booking.meetingStatus === 'completed') return false;
    if (booking.status === 'completed') return false;

    const today = new Date(now);
    today.setHours(0, 0, 0, 0);

    const bookingDate = getBookingDateOnly(booking);
    return !!bookingDate && bookingDate < today;
};

const syncPastBookingsAsMissed = async (bookings: any[]) => {
    const now = new Date();
    const bookingsToUpdate = bookings.filter((booking) => shouldMarkBookingAsMissed(booking, now));

    if (bookingsToUpdate.length === 0) {
        return;
    }

    const operations = bookingsToUpdate.map((booking) => {
        const updateFields: Record<string, any> = {
            meetingStatus: 'missed',
            status: 'missed',
        };

        const fallbackChatExpiresAt = !booking.chatExpiresAt ? getFallbackChatExpiresAt(booking) : null;
        if (fallbackChatExpiresAt) {
            updateFields.chatExpiresAt = fallbackChatExpiresAt;
            booking.chatExpiresAt = fallbackChatExpiresAt;
        }

        booking.meetingStatus = 'missed';
        booking.status = 'missed';

        return {
            updateOne: {
                filter: { _id: booking._id },
                update: { $set: updateFields },
            },
        };
    });

    await Booking.bulkWrite(operations);
};

// @desc    Get user's bookings (meetings)
// @route   GET /api/bookings/my
// @access  Private
export const getUserBookings = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const bookings = await Booking.find({
            user: req.user._id,
            hiddenFromUser: { $ne: req.user._id }
        })
            .populate('expert', 'name email avatar organizationName')
            .populate('package', 'title duration price image finalPrice')
            .sort({ selectedDate: -1 });

        await syncPastBookingsAsMissed(bookings);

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
            .populate('package', 'title duration price image finalPrice customFields');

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

        await syncPastBookingsAsMissed([booking]);

        res.json({
            success: true,
            data: booking,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get expert's meetings (upcoming and past)
// @route   GET /api/bookings/expert/meetings
// @access  Private (Expert only)
export const getExpertMeetings = async (req: AuthRequest, res: Response): Promise<void> => {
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
            .populate('package', 'title duration price image')
            .sort({ selectedDate: -1 });

        await syncPastBookingsAsMissed(bookings);

        // Separate into upcoming and past
        const now = new Date();
        const upcoming = bookings.filter(b => {
            const meetingDate = new Date(b.selectedDate);
            return meetingDate >= now || b.meetingStatus === 'ongoing';
        });
        const past = bookings.filter(b => {
            const meetingDate = new Date(b.selectedDate);
            return meetingDate < now && b.meetingStatus !== 'ongoing';
        });

        res.json({
            success: true,
            data: { upcoming, past },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Start meeting (consultant)
// @route   PUT /api/bookings/:id/start-meeting
// @access  Private (Expert only)
export const startMeeting = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const booking = await Booking.findById(req.params.id)
            .populate('package', 'title');

        if (!booking) {
            res.status(404).json({ success: false, message: 'Booking not found' });
            return;
        }

        if (booking.expert.toString() !== req.user._id.toString()) {
            res.status(403).json({ success: false, message: 'Only the consultant can start the meeting' });
            return;
        }

        if (booking.meetingStatus !== 'upcoming') {
            res.status(400).json({ success: false, message: 'Meeting is already started or completed' });
            return;
        }

        // Check: can only start 15 minutes before meeting time, but allowed until end time
        const meetingDate = new Date(booking.selectedDate);
        const [hours, minutes] = booking.startTime.split(':').map(Number);
        meetingDate.setHours(hours, minutes, 0, 0);

        const [endH, endM] = booking.endTime.split(':').map(Number);
        const meetingEndDate = new Date(booking.selectedDate);
        meetingEndDate.setHours(endH, endM, 0, 0);

        const earliestStart = new Date(meetingDate.getTime() - 15 * 60 * 1000); // 15 mins before
        const now = new Date();

        if (now < earliestStart) {
            const minsLeft = Math.ceil((earliestStart.getTime() - now.getTime()) / 60000);
            res.status(400).json({
                success: false,
                message: `You can start the meeting 15 minutes before the scheduled time. Please wait ${minsLeft} more minute(s).`,
            });
            return;
        }

        // Cannot start after end time — meeting is missed
        if (now > meetingEndDate) {
            booking.meetingStatus = 'missed';
            booking.status = 'missed';
            await booking.save();
            res.status(400).json({
                success: false,
                message: 'Meeting time has passed. This meeting is now marked as missed.',
            });
            return;
        }

        booking.meetingStatus = 'ongoing';
        booking.meetingStartedAt = now;
        await booking.save();

        res.json({
            success: true,
            data: booking,
            message: 'Meeting started successfully',
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    End meeting (consultant)
// @route   PUT /api/bookings/:id/end-meeting
// @access  Private (Expert only)
export const endMeeting = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const booking = await Booking.findById(req.params.id);
        if (!booking) {
            res.status(404).json({ success: false, message: 'Booking not found' });
            return;
        }

        if (booking.expert.toString() !== req.user._id.toString()) {
            res.status(403).json({ success: false, message: 'Only the consultant can end the meeting' });
            return;
        }

        if (booking.meetingStatus !== 'ongoing') {
            res.status(400).json({ success: false, message: 'Meeting must be ongoing to end it' });
            return;
        }

        const now = new Date();

        booking.meetingStatus = 'completed';
        booking.meetingEndedAt = now;
        booking.status = 'completed';
        await booking.save();

        res.json({
            success: true,
            data: booking,
            message: 'Meeting ended successfully',
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Postpone meeting (consultant direct action)
// @route   PUT /api/bookings/:id/postpone
// @access  Private (Expert only)
export const postponeMeeting = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const { newDate, newStartTime, newEndTime, reason } = req.body;

        if (!newDate || !newStartTime || !newEndTime || !reason) {
            res.status(400).json({ success: false, message: 'newDate, newStartTime, newEndTime, and reason are required' });
            return;
        }

        const booking = await Booking.findById(req.params.id)
            .populate('user', 'name email')
            .populate('package', 'title duration');

        if (!booking) {
            res.status(404).json({ success: false, message: 'Booking not found' });
            return;
        }

        if (booking.expert.toString() !== req.user._id.toString()) {
            res.status(403).json({ success: false, message: 'Only the consultant can postpone' });
            return;
        }

        if (booking.meetingStatus === 'completed') {
            res.status(400).json({ success: false, message: 'Cannot postpone a completed meeting' });
            return;
        }

        // Check for overlap with other bookings
        const newDateObj = new Date(newDate);
        const startOfDay = new Date(newDateObj);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(newDateObj);
        endOfDay.setHours(23, 59, 59, 999);

        const overlapping = await Booking.findOne({
            _id: { $ne: booking._id },
            expert: req.user._id,
            selectedDate: { $gte: startOfDay, $lte: endOfDay },
            startTime: newStartTime,
            status: { $ne: 'cancelled' },
        });

        if (overlapping) {
            res.status(400).json({ success: false, message: 'This time slot is already booked. Please choose a different time.' });
            return;
        }

        // Save postpone history
        booking.postponeHistory.push({
            postponedBy: 'consultant',
            oldDate: booking.selectedDate,
            oldStartTime: booking.startTime,
            oldEndTime: booking.endTime,
            newDate: newDateObj,
            newStartTime,
            newEndTime,
            reason,
            requestedAt: new Date(),
            status: 'applied',
        });
        booking.postponeCount += 1;

        // Update booking
        booking.selectedDate = newDateObj;
        booking.selectedDay = newDateObj.getDay();
        booking.startTime = newStartTime;
        booking.endTime = newEndTime;
        booking.meetingStatus = 'upcoming';
        booking.meetingStartedAt = undefined;

        // Recalculate chatExpiresAt: new meeting end date + 1 day
        const newMeetingEndDate = new Date(newDateObj);
        const [eh, em] = newEndTime.split(':').map(Number);
        newMeetingEndDate.setHours(eh, em, 0, 0);
        newMeetingEndDate.setDate(newMeetingEndDate.getDate() + 1);
        booking.chatExpiresAt = newMeetingEndDate;

        // Try to regenerate Zoom meeting
        try {
            const pkg = booking.package as any;
            const meetingTopic = `${pkg?.title || 'Consultation'} - Rescheduled`;
            const meetingDate = new Date(newDateObj);
            const [sh, sm] = newStartTime.split(':').map(Number);
            meetingDate.setHours(sh, sm, 0, 0);
            const durationMinutes = (pkg?.duration || 1) * 60;

            const zoomResult = await createZoomMeeting(meetingTopic, meetingDate.toISOString(), durationMinutes);
            booking.zoomMeetingId = zoomResult.meetingId;
            booking.zoomJoinUrl = zoomResult.joinUrl;
            booking.zoomStartUrl = zoomResult.startUrl;
            booking.zoomPassword = zoomResult.password;
        } catch (zoomError: any) {
            console.error('Zoom meeting recreation failed:', zoomError.message);
        }

        await booking.save();

        // Send notification in chat
        const user = booking.user as any;
        const meetingDateStr = newDateObj.toLocaleDateString('en-US', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        });
        const postponeMsg = `📅 Meeting Postponed\n\n` +
            `The meeting has been rescheduled by the consultant.\n` +
            `📆 New Date: ${meetingDateStr}\n` +
            `⏰ New Time: ${newStartTime} - ${newEndTime}\n` +
            `📝 Reason: ${reason}\n` +
            (booking.zoomJoinUrl ? `🔗 New Zoom Link: ${booking.zoomJoinUrl}\n` : '') +
            (booking.zoomPassword ? `🔑 Password: ${booking.zoomPassword}\n` : '');

        await ChatMessage.create({
            booking: booking._id,
            sender: req.user._id,
            receiver: user._id,
            message: postponeMsg,
            messageType: 'text',
            isRead: false,
        });

        res.json({
            success: true,
            data: booking,
            message: 'Meeting postponed successfully',
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Request postpone (user)
// @route   PUT /api/bookings/:id/request-postpone
// @access  Private (User)
export const requestPostpone = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const { preferredDate, preferredStartTime, preferredEndTime, reason } = req.body;

        if (!reason) {
            res.status(400).json({ success: false, message: 'Reason is required' });
            return;
        }

        const booking = await Booking.findById(req.params.id);
        if (!booking) {
            res.status(404).json({ success: false, message: 'Booking not found' });
            return;
        }

        if (booking.user.toString() !== req.user._id.toString()) {
            res.status(403).json({ success: false, message: 'Only the purchaser can request postponement' });
            return;
        }

        if (booking.meetingStatus === 'completed') {
            res.status(400).json({ success: false, message: 'Cannot postpone a completed meeting' });
            return;
        }

        // Add as pending request
        booking.postponeHistory.push({
            postponedBy: 'user',
            oldDate: booking.selectedDate,
            oldStartTime: booking.startTime,
            oldEndTime: booking.endTime,
            newDate: preferredDate ? new Date(preferredDate) : undefined,
            newStartTime: preferredStartTime || undefined,
            newEndTime: preferredEndTime || undefined,
            reason,
            requestedAt: new Date(),
            status: 'pending',
        });

        await booking.save();

        // Notify consultant via chat
        await ChatMessage.create({
            booking: booking._id,
            sender: req.user._id,
            receiver: booking.expert,
            message: `📋 Postpone Request\n\n` +
                `The user has requested to postpone the meeting.\n` +
                `📝 Reason: ${reason}\n` +
                (preferredDate ? `📆 Preferred Date: ${new Date(preferredDate).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}\n` : '') +
                (preferredStartTime ? `⏰ Preferred Time: ${preferredStartTime} - ${preferredEndTime || 'TBD'}\n` : '') +
                `\nPlease review and respond to this request.`,
            messageType: 'text',
            isRead: false,
        });

        res.json({
            success: true,
            data: booking,
            message: 'Postpone request submitted successfully',
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Handle postpone request (consultant accepts/rejects)
// @route   PUT /api/bookings/:id/handle-postpone/:entryId
// @access  Private (Expert only)
export const handlePostponeRequest = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const { action, newDate, newStartTime, newEndTime, rejectionReason } = req.body;

        if (!action || !['accept', 'reject'].includes(action)) {
            res.status(400).json({ success: false, message: 'Action must be "accept" or "reject"' });
            return;
        }

        const booking = await Booking.findById(req.params.id)
            .populate('user', 'name email')
            .populate('package', 'title duration');

        if (!booking) {
            res.status(404).json({ success: false, message: 'Booking not found' });
            return;
        }

        if (booking.expert.toString() !== req.user._id.toString()) {
            res.status(403).json({ success: false, message: 'Not authorized' });
            return;
        }

        // Find the pending postpone entry
        const entry = (booking.postponeHistory as any).id(req.params.entryId);
        if (!entry || entry.status !== 'pending') {
            res.status(404).json({ success: false, message: 'Postpone request not found or already handled' });
            return;
        }

        const user = booking.user as any;

        if (action === 'reject') {
            entry.status = 'rejected';
            entry.rejectionReason = rejectionReason || 'Request rejected by consultant';
            entry.respondedAt = new Date();
            await booking.save();

            await ChatMessage.create({
                booking: booking._id,
                sender: req.user._id,
                receiver: user._id,
                message: `❌ Postpone Request Rejected\n\n${rejectionReason || 'The consultant has rejected your postpone request.'}`,
                messageType: 'text',
                isRead: false,
            });

            res.json({ success: true, data: booking, message: 'Postpone request rejected' });
            return;
        }

        // Accept: consultant must provide final date/time
        const finalDate = newDate || entry.newDate;
        const finalStartTime = newStartTime || entry.newStartTime;
        const finalEndTime = newEndTime || entry.newEndTime;

        if (!finalDate || !finalStartTime || !finalEndTime) {
            res.status(400).json({ success: false, message: 'newDate, newStartTime, and newEndTime are required to accept' });
            return;
        }

        const finalDateObj = new Date(finalDate);

        // Check overlap
        const startOfDay = new Date(finalDateObj);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(finalDateObj);
        endOfDay.setHours(23, 59, 59, 999);

        const overlapping = await Booking.findOne({
            _id: { $ne: booking._id },
            expert: req.user._id,
            selectedDate: { $gte: startOfDay, $lte: endOfDay },
            startTime: finalStartTime,
            status: { $ne: 'cancelled' },
        });

        if (overlapping) {
            res.status(400).json({ success: false, message: 'This time slot is already booked' });
            return;
        }

        // Update entry
        entry.status = 'applied';
        entry.newDate = finalDateObj;
        entry.newStartTime = finalStartTime;
        entry.newEndTime = finalEndTime;
        entry.respondedAt = new Date();

        // Update booking
        booking.selectedDate = finalDateObj;
        booking.selectedDay = finalDateObj.getDay();
        booking.startTime = finalStartTime;
        booking.endTime = finalEndTime;
        booking.postponeCount += 1;
        booking.meetingStatus = 'upcoming';
        booking.meetingStartedAt = undefined;

        // Recalculate chatExpiresAt
        const newMeetingEnd = new Date(finalDateObj);
        const [eh, em] = finalEndTime.split(':').map(Number);
        newMeetingEnd.setHours(eh, em, 0, 0);
        newMeetingEnd.setDate(newMeetingEnd.getDate() + 1);
        booking.chatExpiresAt = newMeetingEnd;

        // Regenerate Zoom
        try {
            const pkg = booking.package as any;
            const meetingTopic = `${pkg?.title || 'Consultation'} - Rescheduled`;
            const meetingDate = new Date(finalDateObj);
            const [sh, sm] = finalStartTime.split(':').map(Number);
            meetingDate.setHours(sh, sm, 0, 0);
            const durationMinutes = (pkg?.duration || 1) * 60;

            const zoomResult = await createZoomMeeting(meetingTopic, meetingDate.toISOString(), durationMinutes);
            booking.zoomMeetingId = zoomResult.meetingId;
            booking.zoomJoinUrl = zoomResult.joinUrl;
            booking.zoomStartUrl = zoomResult.startUrl;
            booking.zoomPassword = zoomResult.password;
        } catch (zoomError: any) {
            console.error('Zoom meeting recreation failed:', zoomError.message);
        }

        await booking.save();

        const meetingDateStr = finalDateObj.toLocaleDateString('en-US', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        });

        await ChatMessage.create({
            booking: booking._id,
            sender: req.user._id,
            receiver: user._id,
            message: `✅ Postpone Request Accepted\n\n` +
                `The meeting has been rescheduled.\n` +
                `📆 New Date: ${meetingDateStr}\n` +
                `⏰ New Time: ${finalStartTime} - ${finalEndTime}\n` +
                (booking.zoomJoinUrl ? `🔗 New Zoom Link: ${booking.zoomJoinUrl}\n` : '') +
                (booking.zoomPassword ? `🔑 Password: ${booking.zoomPassword}\n` : ''),
            messageType: 'text',
            isRead: false,
        });

        res.json({
            success: true,
            data: booking,
            message: 'Postpone request accepted and meeting rescheduled',
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

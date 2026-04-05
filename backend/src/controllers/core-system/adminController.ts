import { Response } from 'express';
import User from '../../models/core-system/User.js';
import RoleApplication from '../../models/core-system/RoleApplication.js';
import Product from '../../models/marketplace/Product.js';
import Job from '../../models/jobs/Job.js';
import Report from '../../models/core-system/Report.js';
import Booking from '../../models/consultant/Booking.js';
import WithdrawalRequest from '../../models/core-system/WithdrawalRequest.js';
import RefundRequest from '../../models/consultant/RefundRequest.js';
import ChatMessage from '../../models/core-system/ChatMessage.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';
import { createZoomMeeting } from '../../utils/zoomService.js';

// ==================== DASHBOARD ====================

// @desc    Get admin dashboard stats
// @route   GET /api/admin/dashboard
// @access  Private/Admin
export const getDashboardStats = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const totalUsers = await User.countDocuments({ role: 'user' });
    const totalAdmins = await User.countDocuments({ role: 'admin' });
    const pendingApplications = await RoleApplication.countDocuments({ status: 'pending' });
    const pendingReports = await Report.countDocuments({ status: 'pending' });
    const totalProducts = await Product.countDocuments();
    const totalJobs = await Job.countDocuments();
    const activeFarmers = await User.countDocuments({ roles: 'farmer' });
    const activeOrganizations = await User.countDocuments({ roles: 'organization' });
    const activeExperts = await User.countDocuments({ roles: 'expert' });

    res.json({
      success: true,
      data: {
        users: {
          total: totalUsers,
          admins: totalAdmins,
          farmers: activeFarmers,
          organizations: activeOrganizations,
          experts: activeExperts,
        },
        applications: {
          pending: pendingApplications,
        },
        reports: {
          pending: pendingReports,
        },
        marketplace: {
          products: totalProducts,
        },
        jobs: {
          total: totalJobs,
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// ==================== MISSED MEETINGS ====================

const getBookingEndDate = (booking: any): Date | null => {
  if (!booking?.selectedDate || !booking?.endTime) return null;

  const dateStr = booking.selectedDate.toISOString().split('T')[0];
  const [hours, minutes] = booking.endTime.split(':').map(Number);
  const endDate = new Date(`${dateStr}T00:00:00`);
  endDate.setHours(hours || 0, minutes || 0, 0, 0);
  return endDate;
};

const getBookingDateOnly = (booking: any): Date | null => {
  if (!booking?.selectedDate) return null;
  const bookingDate = new Date(booking.selectedDate);
  bookingDate.setHours(0, 0, 0, 0);
  return bookingDate;
};

const isPendingMissedMeeting = (booking: any, now: Date): boolean => {
  if (!booking || booking.status === 'cancelled') return false;
  if (booking.status === 'completed' && booking.meetingStatus === 'completed') return false;

  if (booking.meetingStatus === 'missed' || booking.status === 'missed') return true;
  if (booking.meetingStatus !== 'upcoming') return false;

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const bookingDate = getBookingDateOnly(booking);
  if (bookingDate && bookingDate < today) return true;

  const endDate = getBookingEndDate(booking);
  return endDate ? now > endDate : false;
};

const isCompletedMissedMeeting = (booking: any): boolean => {
  if (!booking) return false;
  if (booking.status !== 'completed' || booking.meetingStatus !== 'completed') return false;

  if (booking.resolvedFromMissedMeeting) return true;

  // Backward-compatible heuristic for older records that were marked complete
  // from the missed-meeting flow before the explicit flag existed.
  return !booking.meetingStartedAt && !booking.meetingEndedAt;
};

const hasAdminRescheduleHistory = (booking: any): boolean => {
  if (!booking || !Array.isArray(booking.postponeHistory)) return false;

  return booking.postponeHistory.some((entry: any) => {
    const reason = typeof entry?.reason === 'string' ? entry.reason.toLowerCase() : '';
    return entry?.postponedBy === 'admin' || reason.includes('rescheduled by admin');
  });
};

const isResolvedMissedMeeting = (booking: any): boolean => {
  if (!booking) return false;
  if (booking.resolvedFromMissedMeeting) return true;
  if (isCompletedMissedMeeting(booking)) return true;

  // Backward-compatible fallback for older admin-rescheduled missed meetings
  // that were saved before the explicit resolved flag existed.
  if (booking.status === 'confirmed' && booking.meetingStatus === 'upcoming' && hasAdminRescheduleHistory(booking)) {
    return true;
  }

  return false;
};

// @desc    Get all missed meetings
// @route   GET /api/admin/missed-meetings
// @access  Private/Admin
export const getAllMissedMeetings = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const requestedStatus = typeof req.query.status === 'string' ? req.query.status : 'pending';
    const statusFilter = ['pending', 'completed', 'all'].includes(requestedStatus) ? requestedStatus : 'pending';

    // Find bookings related to the missed-meeting flow
    const allBookings = await Booking.find({
      status: { $in: ['confirmed', 'completed', 'missed', 'cancelled'] },
    })
      .populate('user', 'name email avatar phone address location deliveryAddress roles')
      .populate('expert', 'name email avatar phone organizationName expertise location roles')
      .populate('package', 'title description price finalPrice serviceCharge duration image currency expertise status customFields')
      .sort({ selectedDate: -1, startTime: -1 });

    const now = new Date();
    const pendingMeetings = allBookings.filter((booking) => isPendingMissedMeeting(booking, now));
    const completedMeetings = allBookings.filter((booking) => isCompletedMissedMeeting(booking));
    const allTrackedMeetings = allBookings.filter((booking) => isPendingMissedMeeting(booking, now) || isResolvedMissedMeeting(booking));

    const missedMeetings = allBookings.filter((booking) => {
      if (statusFilter === 'pending') return isPendingMissedMeeting(booking, now);
      if (statusFilter === 'completed') return isCompletedMissedMeeting(booking);
      return isPendingMissedMeeting(booking, now) || isResolvedMissedMeeting(booking);
    });

    res.json({
      success: true,
      data: missedMeetings,
      count: missedMeetings.length,
      counts: {
        pending: pendingMeetings.length,
        completed: completedMeetings.length,
        all: allTrackedMeetings.length,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Reschedule a missed meeting (admin)
// @route   PUT /api/admin/missed-meetings/:bookingId/reschedule
// @access  Private/Admin
export const rescheduleMissedMeeting = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { newDate, newStartTime, newEndTime, reason } = req.body;

    if (!newDate || !newStartTime || !newEndTime) {
      res.status(400).json({ success: false, message: 'newDate, newStartTime, and newEndTime are required' });
      return;
    }

    const booking = await Booking.findById(req.params.bookingId)
      .populate('user', 'name email')
      .populate('expert', 'name email')
      .populate('package', 'title duration');

    if (!booking) {
      res.status(404).json({ success: false, message: 'Booking not found' });
      return;
    }

    const newDateObj = new Date(newDate);

    // Check for overlap
    const startOfDay = new Date(newDateObj);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(newDateObj);
    endOfDay.setHours(23, 59, 59, 999);

    const overlapping = await Booking.findOne({
      _id: { $ne: booking._id },
      expert: booking.expert._id,
      selectedDate: { $gte: startOfDay, $lte: endOfDay },
      startTime: newStartTime,
      status: { $ne: 'cancelled' },
    });

    if (overlapping) {
      res.status(400).json({ success: false, message: 'This time slot is already booked for this expert' });
      return;
    }

    // Save postpone history
    booking.postponeHistory.push({
      postponedBy: 'admin',
      oldDate: booking.selectedDate,
      oldStartTime: booking.startTime,
      oldEndTime: booking.endTime,
      newDate: newDateObj,
      newStartTime,
      newEndTime,
      reason: reason || 'Rescheduled by admin',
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
    booking.status = 'confirmed';
    booking.meetingStartedAt = undefined;
    booking.meetingEndedAt = undefined;
    booking.resolvedFromMissedMeeting = true;

    // Recalculate chatExpiresAt
    const newMeetingEndDate = new Date(newDateObj);
    const [eh, em] = newEndTime.split(':').map(Number);
    newMeetingEndDate.setHours(eh, em, 0, 0);
    newMeetingEndDate.setDate(newMeetingEndDate.getDate() + 1);
    booking.chatExpiresAt = newMeetingEndDate;

    // Try to recreate Zoom meeting
    try {
      const pkg = booking.package as any;
      const meetingTopic = `${pkg?.title || 'Consultation'} - Rescheduled by Admin`;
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

    const user = booking.user as any;
    const expert = booking.expert as any;
    const meetingDateStr = newDateObj.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const rescheduleMessage =
      `📅 Meeting Rescheduled\n\n` +
      `This meeting has been rescheduled by admin.\n` +
      `📆 New Date: ${meetingDateStr}\n` +
      `⏰ New Time: ${newStartTime} - ${newEndTime}\n` +
      `📝 Reason: ${reason || 'Rescheduled by admin'}\n` +
      (booking.zoomJoinUrl ? `🔗 Join Link: ${booking.zoomJoinUrl}\n` : '') +
      (booking.zoomPassword ? `🔑 Password: ${booking.zoomPassword}\n` : '');

    await ChatMessage.create({
      booking: booking._id,
      sender: expert._id,
      receiver: user._id,
      message: rescheduleMessage,
      messageType: 'text',
      isRead: false,
    });

    res.json({
      success: true,
      data: booking,
      message: 'Meeting rescheduled successfully',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Cancel a missed meeting and create refund request
// @route   PUT /api/admin/missed-meetings/:bookingId/cancel
// @access  Private/Admin
export const cancelMissedMeeting = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { reason } = req.body;

    const booking = await Booking.findById(req.params.bookingId)
      .populate('user', 'name email')
      .populate('expert', 'name email')
      .populate('package', 'title price finalPrice');

    if (!booking) {
      res.status(404).json({ success: false, message: 'Booking not found' });
      return;
    }

    // Mark booking as cancelled
    booking.status = 'cancelled';
    booking.meetingStatus = 'missed';
    booking.resolvedFromMissedMeeting = true;
    await booking.save();

    // Auto-create refund request
    const refund = await RefundRequest.create({
      booking: booking._id,
      user: booking.user._id,
      expert: booking.expert._id,
      package: booking.package._id || booking.package,
      amount: booking.amountPaid,
      reason: reason || 'Meeting cancelled by admin due to missed meeting',
      type: 'meeting_cancelled',
      status: 'pending',
      createdBy: req.user!._id,
    });

    res.json({
      success: true,
      data: { booking, refund },
      message: 'Meeting cancelled and refund request created',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// ==================== ADMIN PAYMENT REQUESTS ====================

// @desc    Get all payment requests (withdrawals + refunds)
// @route   GET /api/admin/payment-requests
// @access  Private/Admin
export const getAllPaymentRequests = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { type, status } = req.query;

    let withdrawals: any[] = [];
    let refunds: any[] = [];

    if (!type || type === 'withdrawal' || type === 'all') {
      const wQuery: any = {};
      if (status && status !== 'all') wQuery.status = status;
      withdrawals = await WithdrawalRequest.find(wQuery)
        .populate('consultant', 'name email avatar organizationName phone')
        .populate('completedBy', 'name email')
        .sort({ createdAt: -1 });
    }

    if (!type || type === 'refund' || type === 'all') {
      const rQuery: any = {};
      if (status && status !== 'all') rQuery.status = status;
      refunds = await RefundRequest.find(rQuery)
        .populate('user', 'name email avatar phone')
        .populate('expert', 'name email avatar')
        .populate('package', 'title price')
        .populate('booking', 'selectedDate startTime endTime amountPaid')
        .populate('createdBy', 'name')
        .populate('completedBy', 'name')
        .sort({ createdAt: -1 });
    }

    res.json({
      success: true,
      data: {
        withdrawals,
        refunds,
        counts: {
          pendingWithdrawals: withdrawals.filter(w => w.status === 'pending').length,
          pendingRefunds: refunds.filter(r => r.status === 'pending').length,
        },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Update refund request status
// @route   PUT /api/admin/payment-requests/refunds/:id
// @access  Private/Admin
export const updateRefundStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, rejectionReason, notes } = req.body;

    if (!status || !['completed', 'rejected'].includes(status)) {
      res.status(400).json({ success: false, message: 'Status must be "completed" or "rejected"' });
      return;
    }

    const refund = await RefundRequest.findById(req.params.id);
    if (!refund) {
      res.status(404).json({ success: false, message: 'Refund request not found' });
      return;
    }

    if (refund.status !== 'pending') {
      res.status(400).json({ success: false, message: 'Only pending requests can be updated' });
      return;
    }

    refund.status = status;
    refund.completedBy = req.user!._id;
    if (notes) refund.notes = notes;

    if (status === 'completed') {
      refund.completedAt = new Date();
    } else if (status === 'rejected') {
      refund.rejectionReason = rejectionReason || 'Rejected by admin';
    }


    await refund.save();

    res.json({
      success: true,
      data: refund,
      message: `Refund request ${status}`,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Mark a missed meeting as completed (admin)
// @route   PUT /api/admin/missed-meetings/:bookingId/complete
// @access  Private/Admin
export const completeMissedMeeting = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const booking = await Booking.findById(req.params.bookingId);
    if (!booking) {
      res.status(404).json({ success: false, message: 'Booking not found' });
      return;
    }

    booking.meetingStatus = 'completed';
    booking.status = 'completed';
    booking.resolvedFromMissedMeeting = true;
    await booking.save();

    res.json({
      success: true,
      data: booking,
      message: 'Meeting marked as completed',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

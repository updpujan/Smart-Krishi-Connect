import { Response } from 'express';
import Booking from '../../models/consultant/Booking.js';
import ChatMessage from '../../models/core-system/ChatMessage.js';
import ExpertPackage from '../../models/consultant/ExpertPackage.js';
import WithdrawalRequest from '../../models/core-system/WithdrawalRequest.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';

// @desc    Get expert's clients (from bookings) with unread message counts
// @route   GET /api/expert/subscribers
// @access  Private (Expert)
export const getExpertSubscribers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    if (!req.user.roles.includes('expert')) {
      res.status(403).json({ success: false, message: 'Only experts can view their clients' });
      return;
    }

    // Get all bookings for this expert
    const bookings = await Booking.find({
      expert: req.user._id,
      status: { $ne: 'cancelled' },
      hiddenFromUser: { $ne: req.user._id },
    })
      .populate('user', 'name email avatar organizationName')
      .populate('package', 'title')
      .sort({ createdAt: -1 });

    // Get unread message counts for each booking
    const clientsWithCounts = await Promise.all(
      bookings.map(async (booking) => {
        const unreadCount = await ChatMessage.countDocuments({
          booking: booking._id,
          receiver: req.user!._id,
          isRead: false,
        });

        const lastMessage = await ChatMessage.findOne({
          booking: booking._id,
        })
          .sort({ createdAt: -1 })
          .populate('sender', 'name');

        return {
          booking,
          unreadCount,
          lastMessage: lastMessage || null,
        };
      })
    );

    res.json({
      success: true,
      data: clientsWithCounts,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get expert's packages
// @route   GET /api/expert/packages
// @access  Private (Expert)
export const getExpertPackages = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    if (!req.user.roles.includes('expert')) {
      res.status(403).json({ success: false, message: 'Only experts can view their packages' });
      return;
    }

    const packages = await ExpertPackage.find({
      expert: req.user._id,
      status: { $ne: 'deleted' },
    })
      .populate('expert', 'name email avatar organizationName')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: packages,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get expert dashboard stats
// @route   GET /api/expert/stats
// @access  Private (Expert)
export const getExpertStats = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    if (!req.user.roles.includes('expert')) {
      res.status(403).json({ success: false, message: 'Only experts can view their stats' });
      return;
    }

    // Get all packages (excluding deleted)
    const allPackages = await ExpertPackage.find({
      expert: req.user._id,
      status: { $ne: 'deleted' },
    });
    const totalPackages = allPackages.length;
    const activePackages = allPackages.filter(pkg => pkg.status === 'active').length;

    // Calculate average rating
    let totalRating = 0;
    let ratingsCount = 0;
    allPackages.forEach(pkg => {
      if (pkg.averageRating && pkg.totalRatings) {
        totalRating += pkg.averageRating * pkg.totalRatings;
        ratingsCount += pkg.totalRatings;
      }
    });
    const averageRating = ratingsCount > 0 ? totalRating / ratingsCount : 0;

    // Get all confirmed bookings
    const allBookings = await Booking.find({
      expert: req.user._id,
      status: { $ne: 'cancelled' },
    })
      .populate('user', 'name email organizationName')
      .populate('package', 'title price finalPrice')
      .sort({ createdAt: -1 });

    const totalClients = allBookings.length;

    // Financial calculations

    // Pending = earnings from bookings where meeting hasn't completed
    const pendingAmount = allBookings
      .filter(b => b.meetingStatus !== 'completed')
      .reduce((sum, b) => sum + (b.consultantEarning || 0), 0);

    // Already withdrawn (total of all completed withdrawal requests for expert role only) — includes commission
    const withdrawnResult = await WithdrawalRequest.aggregate([
      { $match: { consultant: req.user._id, type: 'expert', status: 'completed' } },
      { $group: { _id: null, total: { $sum: { $add: ['$amount', { $ifNull: ['$commission', 0] }] } } } },
    ]);
    const totalWithdrawn = withdrawnResult.length > 0 ? withdrawnResult[0].total : 0;

    // Pending withdrawal requests (requested but not paid yet, expert role only) — includes commission
    const pendingWithdrawalResult = await WithdrawalRequest.aggregate([
      { $match: { consultant: req.user._id, type: 'expert', status: 'pending' } },
      { $group: { _id: null, total: { $sum: { $add: ['$amount', { $ifNull: ['$commission', 0] }] } } } },
    ]);
    const totalPendingWithdrawals = pendingWithdrawalResult.length > 0 ? pendingWithdrawalResult[0].total : 0;

    // Total Earned = total amount already successfully withdrawn
    const totalEarned = totalWithdrawn;

    // Withdrawal balance = completed earnings minus already withdrawn minus pending requests
    const completedEarnings = allBookings
      .filter(b => b.meetingStatus === 'completed')
      .reduce((sum, b) => sum + (b.consultantEarning || 0), 0);
    const withdrawalAmount = completedEarnings - totalWithdrawn - totalPendingWithdrawals;

    // Add pending withdrawals to pendingAmount so expert sees the money is "in process"
    const totalPending = pendingAmount + totalPendingWithdrawals;

    // Recent bookings (last 10)
    const recentBookings = allBookings.slice(0, 10);

    res.json({
      success: true,
      data: {
        totalEarned,
        pendingAmount: totalPending,
        withdrawalAmount,
        totalPackages,
        activePackages,
        totalClients,
        averageRating,
        recentBookings,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

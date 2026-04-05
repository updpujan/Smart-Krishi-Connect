import { Response } from 'express';
import WithdrawalRequest from '../../models/core-system/WithdrawalRequest.js';
import Booking from '../../models/consultant/Booking.js';
import User from '../../models/core-system/User.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';

// @desc    Create withdrawal request
// @route   POST /api/withdrawals
// @access  Private (Expert)
export const createWithdrawalRequest = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const isExpert = req.user.roles?.includes('expert');
        const isVendor = req.user.roles?.includes('farmer') || req.user.roles?.includes('organization');

        if (!isExpert && !isVendor) {
            res.status(403).json({ success: false, message: 'Only consultants and vendors can request withdrawals' });
            return;
        }

        const { amount, type: requestType, paymentMethodId } = req.body;

        // Determine withdrawal type — if explicitly passed use it, otherwise infer
        let withdrawalType: 'expert' | 'vendor' = 'expert';
        if (requestType === 'vendor' || requestType === 'expert') {
            withdrawalType = requestType;
        } else if (isVendor && !isExpert) {
            withdrawalType = 'vendor';
        }

        // Validate user actually has the role for the requested type
        if (withdrawalType === 'vendor' && !isVendor) {
            res.status(403).json({ success: false, message: 'You are not a vendor' });
            return;
        }
        if (withdrawalType === 'expert' && !isExpert) {
            res.status(403).json({ success: false, message: 'You are not an expert' });
            return;
        }

        if (!amount || amount <= 0) {
            res.status(400).json({ success: false, message: 'Valid amount is required' });
            return;
        }

        if (amount < 500) {
            res.status(400).json({ success: false, message: 'Minimum amount to withdraw is 500' });
            return;
        }

        let availableBalance = 0;

        if (withdrawalType === 'vendor') {
            // For vendors: calculate from delivered orders
            const Order = (await import('../../models/marketplace/Order.js')).default;
            const deliveredOrders = await Order.find({
                seller: req.user._id,
                paymentStatus: 'completed',
                orderStatus: 'delivered',
            });
            const deliveredEarnings = deliveredOrders.reduce((sum: number, order: any) => sum + order.totalAmount, 0);

            const withdrawnResult = await WithdrawalRequest.aggregate([
                { $match: { consultant: req.user._id, type: 'vendor', status: 'completed' } },
                { $group: { _id: null, total: { $sum: { $add: ['$amount', { $ifNull: ['$commission', 0] }] } } } },
            ]);
            const totalWithdrawn = withdrawnResult.length > 0 ? withdrawnResult[0].total : 0;

            const pendingResult = await WithdrawalRequest.aggregate([
                { $match: { consultant: req.user._id, type: 'vendor', status: 'pending' } },
                { $group: { _id: null, total: { $sum: { $add: ['$amount', { $ifNull: ['$commission', 0] }] } } } },
            ]);
            const totalPending = pendingResult.length > 0 ? pendingResult[0].total : 0;

            availableBalance = deliveredEarnings - totalWithdrawn - totalPending;
        } else {
            // For experts: calculate from completed bookings
            const completedBookings = await Booking.find({
                expert: req.user._id,
                meetingStatus: 'completed',
                status: { $ne: 'cancelled' },
            });

            const completedEarnings = completedBookings.reduce((sum, b) => sum + (b.consultantEarning || 0), 0);

            const withdrawnResult = await WithdrawalRequest.aggregate([
                { $match: { consultant: req.user._id, type: 'expert', status: 'completed' } },
                { $group: { _id: null, total: { $sum: { $add: ['$amount', { $ifNull: ['$commission', 0] }] } } } },
            ]);
            const totalWithdrawn = withdrawnResult.length > 0 ? withdrawnResult[0].total : 0;

            const pendingResult = await WithdrawalRequest.aggregate([
                { $match: { consultant: req.user._id, type: 'expert', status: 'pending' } },
                { $group: { _id: null, total: { $sum: { $add: ['$amount', { $ifNull: ['$commission', 0] }] } } } },
            ]);
            const totalPending = pendingResult.length > 0 ? pendingResult[0].total : 0;

            availableBalance = completedEarnings - totalWithdrawn - totalPending;
        }

        // Commission = 0.5% of withdrawal amount (kept by platform)
        const commission = +(amount * 0.005).toFixed(2);
        const totalDeduction = +(amount + commission).toFixed(2);

        if (totalDeduction > availableBalance) {
            res.status(400).json({
                success: false,
                message: `Requested amount (+ 0.5% commission = NRS ${commission}) exceeds available balance of NRS ${availableBalance}`,
            });
            return;
        }

        // Resolve selected payment method snapshot
        let paymentMethodSnapshot: any = undefined;
        if (paymentMethodId) {
            const fullUser = await User.findById(req.user._id);
            const selectedMethod = fullUser?.paymentMethods.find(
                (m: any) => m._id.toString() === paymentMethodId
            );
            if (!selectedMethod) {
                res.status(400).json({ success: false, message: 'Selected payment method not found' });
                return;
            }
            paymentMethodSnapshot = {
                type: selectedMethod.type,
                label: selectedMethod.label,
                holderName: selectedMethod.holderName,
                accountNumber: selectedMethod.accountNumber,
                bankName: selectedMethod.bankName,
                branchName: selectedMethod.branchName,
                phoneNumber: selectedMethod.phoneNumber,
                additionalInfo: selectedMethod.additionalInfo,
            };
        }

        const request = await WithdrawalRequest.create({
            consultant: req.user._id,
            amount,
            commission,
            type: withdrawalType,
            status: 'pending',
            requestedAt: new Date(),
            ...(paymentMethodSnapshot && { paymentMethod: paymentMethodSnapshot }),
        });

        res.status(201).json({
            success: true,
            data: request,
            message: 'Withdrawal request submitted successfully',
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get my withdrawal requests
// @route   GET /api/withdrawals/my
// @access  Private (Expert/Vendor)
export const getMyWithdrawalRequests = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const { type } = req.query;
        const query: any = { consultant: req.user._id };
        if (type === 'vendor' || type === 'expert') {
            query.type = type;
        }

        const requests = await WithdrawalRequest.find(query)
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            data: requests,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get all withdrawal requests (Admin)
// @route   GET /api/withdrawals
// @access  Private/Admin
export const getAllWithdrawalRequests = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const { status } = req.query;
        const query: any = {};
        if (status) {
            query.status = status;
        } else {
            query.status = { $ne: 'cancelled' };
        }

        const requests = await WithdrawalRequest.find(query)
            .populate('consultant', 'name email avatar organizationName')
            .populate('completedBy', 'name email')
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            data: requests,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Update withdrawal request status (Admin)
// @route   PUT /api/withdrawals/:id
// @access  Private/Admin
export const updateWithdrawalStatus = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const { status, rejectionReason } = req.body;

        if (!status || !['completed', 'rejected'].includes(status)) {
            res.status(400).json({ success: false, message: 'Status must be "completed" or "rejected"' });
            return;
        }

        const request = await WithdrawalRequest.findById(req.params.id);
        if (!request) {
            res.status(404).json({ success: false, message: 'Request not found' });
            return;
        }

        if (request.status !== 'pending') {
            res.status(400).json({ success: false, message: 'Only pending requests can be updated' });
            return;
        }

        request.status = status;
        request.completedBy = req.user._id;

        if (status === 'completed') {
            request.completedAt = new Date();
        } else if (status === 'rejected') {
            request.rejectionReason = rejectionReason || 'Rejected by admin';
        }

        await request.save();

        res.json({
            success: true,
            data: request,
            message: `Withdrawal request ${status}`,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Cancel withdrawal request (Expert)
// @route   PUT /api/withdrawals/:id/cancel
// @access  Private (Expert)
export const cancelWithdrawalRequest = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const request = await WithdrawalRequest.findById(req.params.id);

        if (!request) {
            res.status(404).json({ success: false, message: 'Request not found' });
            return;
        }

        // Ensure the request belongs to the user
        if (request.consultant.toString() !== req.user._id.toString()) {
            res.status(403).json({ success: false, message: 'Not authorized to cancel this request' });
            return;
        }

        if (request.status !== 'pending') {
            res.status(400).json({ success: false, message: 'Only pending requests can be cancelled' });
            return;
        }

        request.status = 'cancelled';
        await request.save();

        res.json({
            success: true,
            data: request,
            message: 'Withdrawal request cancelled successfully',
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

import { Response } from 'express';
import Order from '../../models/marketplace/Order.js';
import Product from '../../models/marketplace/Product.js';
import WithdrawalRequest from '../../models/core-system/WithdrawalRequest.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';

// @desc    Get vendor dashboard stats
// @route   GET /api/vendor/stats
// @access  Private (Farmer/Organization)
export const getDashboardStats = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const userId = req.user._id;

        // 1. Total Sales & Earnings (Completed Orders)
        const completedOrders = await Order.find({
            seller: userId,
            paymentStatus: 'completed'
        });

        const totalSalesEarnings = completedOrders.reduce((sum, order) => sum + order.totalAmount, 0);
        const totalSales = completedOrders.length;

        // 2. Pending Orders
        const pendingOrdersCount = await Order.countDocuments({
            seller: userId,
            orderStatus: { $in: ['placed', 'processing'] }
        });

        // 3. Products Stats
        const totalProducts = await Product.countDocuments({ seller: userId });
        const lowStockProducts = await Product.countDocuments({
            seller: userId,
            quantity: { $lt: 10 }
        });

        // 4. Recent Sales (Last 5)
        const recentOrders = await Order.find({ seller: userId })
            .sort({ createdAt: -1 })
            .limit(5)
            .populate('items.product', 'name')
            .populate('buyer', 'name');

        // 5. Sales Chart Data (Last 7 Days)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const salesRef = await Order.aggregate([
            {
                $match: {
                    seller: userId,
                    createdAt: { $gte: sevenDaysAgo },
                    paymentStatus: 'completed'
                }
            },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    amount: { $sum: "$totalAmount" }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        // 6. Financial stats for withdrawal
        // Delivered order earnings (withdrawable source)
        const deliveredOrders = await Order.find({
            seller: userId,
            paymentStatus: 'completed',
            orderStatus: 'delivered',
        });
        const deliveredEarnings = deliveredOrders.reduce((sum, order) => sum + order.totalAmount, 0);

        // Pending earnings (paid but not yet delivered)
        const pendingEarningOrders = await Order.find({
            seller: userId,
            paymentStatus: 'completed',
            orderStatus: { $in: ['placed', 'processing', 'shipped'] },
        });
        const pendingEarnings = pendingEarningOrders.reduce((sum, order) => sum + order.totalAmount, 0);

        // Already withdrawn (vendor-only) — includes commission deduction
        const withdrawnResult = await WithdrawalRequest.aggregate([
            { $match: { consultant: userId, type: 'vendor', status: 'completed' } },
            { $group: { _id: null, total: { $sum: { $add: ['$amount', { $ifNull: ['$commission', 0] }] } } } },
        ]);
        const totalWithdrawn = withdrawnResult.length > 0 ? withdrawnResult[0].total : 0;

        // Pending withdrawal requests (vendor-only) — includes commission deduction
        const pendingWithdrawalResult = await WithdrawalRequest.aggregate([
            { $match: { consultant: userId, type: 'vendor', status: 'pending' } },
            { $group: { _id: null, total: { $sum: { $add: ['$amount', { $ifNull: ['$commission', 0] }] } } } },
        ]);
        const totalPendingWithdrawals = pendingWithdrawalResult.length > 0 ? pendingWithdrawalResult[0].total : 0;

        const totalEarned = totalWithdrawn;
        const withdrawalAmount = deliveredEarnings - totalWithdrawn - totalPendingWithdrawals;

        res.json({
            success: true,
            data: {
                earnings: totalSalesEarnings,
                salesCount: totalSales,
                pendingOrders: pendingOrdersCount,
                products: {
                    total: totalProducts,
                    lowStock: lowStockProducts
                },
                recentOrders,
                salesChart: salesRef,
                // Financial stats for withdrawal
                totalEarned,
                pendingEarnings: pendingEarnings + totalPendingWithdrawals,
                withdrawalAmount: Math.max(0, withdrawalAmount),
            }
        });

    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

import { Response } from 'express';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import { AuthRequest } from '../middleware/auth.js';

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

        const totalEarnings = completedOrders.reduce((sum, order) => sum + order.totalAmount, 0);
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

        res.json({
            success: true,
            data: {
                earnings: totalEarnings,
                salesCount: totalSales,
                pendingOrders: pendingOrdersCount,
                products: {
                    total: totalProducts,
                    lowStock: lowStockProducts
                },
                recentOrders,
                salesChart: salesRef
            }
        });

    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

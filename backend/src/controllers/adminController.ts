import { Response } from 'express';
import User from '../models/User.js';
import RoleApplication from '../models/RoleApplication.js';
import Product from '../models/Product.js';
import Job from '../models/Job.js';
import Report from '../models/Report.js';
import ForumPost from '../models/ForumPost.js';
import Order from '../models/Order.js';
import Consultation from '../models/Consultation.js';
import ExpertPackage from '../models/ExpertPackage.js';
import Subscription from '../models/Subscription.js';
import Booking from '../models/Booking.js';
import JobApplication from '../models/JobApplication.js';
import Payment from '../models/Payment.js';
import { AuthRequest } from '../middleware/auth.js';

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

// ==================== USER MANAGEMENT ====================

// @desc    Get all users with search/filter/pagination
// @route   GET /api/admin/users
// @access  Private/Admin
export const getAllUsers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const search = (req.query.search as string) || '';
    const roleFilter = (req.query.role as string) || '';
    const statusFilter = (req.query.status as string) || '';

    const query: any = {};

    // Search by name or email
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    // Filter by role (farmer, organization, expert)
    if (roleFilter) {
      query.roles = roleFilter;
    }

    // Filter by status
    if (statusFilter === 'active') {
      query.isActive = true;
      query.$and = [
        { $or: [{ suspendedUntil: null }, { suspendedUntil: { $lt: new Date() } }] },
      ];
    } else if (statusFilter === 'suspended') {
      query.suspendedUntil = { $gt: new Date() };
    } else if (statusFilter === 'banned') {
      query.isActive = false;
    }

    const total = await User.countDocuments(query);
    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          total,
          page,
          pages: Math.ceil(total / limit),
          limit,
        },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get user by ID with related data
// @route   GET /api/admin/users/:id
// @access  Private/Admin
export const getUserById = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    // Gather related stats
    const [productCount, jobCount, forumPostCount, orderCount, reportCount] = await Promise.all([
      Product.countDocuments({ seller: user._id }),
      Job.countDocuments({ postedBy: user._id }),
      ForumPost.countDocuments({ author: user._id }),
      Order.countDocuments({ $or: [{ buyer: user._id }, { seller: user._id }] }),
      Report.countDocuments({ reportedUser: user._id }),
    ]);

    res.json({
      success: true,
      data: {
        user,
        stats: {
          products: productCount,
          jobs: jobCount,
          forumPosts: forumPostCount,
          orders: orderCount,
          reportsAgainst: reportCount,
        },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Moderate a user (warn, block feature, suspend, ban, unblock)
// @route   PUT /api/admin/users/:id/moderate
// @access  Private/Admin
export const moderateUser = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { action, reason, details, duration } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    const moderationEntry = {
      action,
      reason,
      details: details || '',
      performedBy: req.user!._id,
      date: new Date(),
    };

    switch (action) {
      case 'warning':
        user.warningCount += 1;
        // Auto-ban after 5 warnings
        if (user.warningCount >= 5) {
          user.isActive = false;
          user.moderationHistory.push({
            ...moderationEntry,
            action: 'ban',
            reason: `Auto-banned: reached ${user.warningCount} warnings. Last warning: ${reason}`,
          } as any);
        }
        break;

      case 'block_feature':
        if (details && !user.blockedFeatures.includes(details)) {
          user.blockedFeatures.push(details);
        }
        break;

      case 'unblock_feature':
        if (details) {
          user.blockedFeatures = user.blockedFeatures.filter((f: string) => f !== details);
        }
        break;

      case 'suspend':
        // duration in days
        const days = parseInt(duration) || 7;
        user.suspendedUntil = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
        break;

      case 'unsuspend':
        user.suspendedUntil = undefined;
        break;

      case 'ban':
        user.isActive = false;
        break;

      case 'unban':
        user.isActive = true;
        user.suspendedUntil = undefined;
        break;

      default:
        res.status(400).json({ success: false, message: 'Invalid moderation action' });
        return;
    }

    user.moderationHistory.push(moderationEntry as any);
    await user.save();

    res.json({
      success: true,
      message: `User ${action} action completed successfully`,
      data: { user },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// ==================== PRODUCT MANAGEMENT ====================

// @desc    Get all products with search/filter/pagination
// @route   GET /api/admin/products-manage
// @access  Private/Admin
export const getAllProductsAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const search = (req.query.search as string) || '';
    const categoryFilter = (req.query.category as string) || '';
    const typeFilter = (req.query.type as string) || '';
    const statusFilter = (req.query.status as string) || '';

    const query: any = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }
    if (categoryFilter) query.category = categoryFilter;
    if (typeFilter) query.type = typeFilter;
    if (statusFilter) query.status = statusFilter;

    const total = await Product.countDocuments(query);
    const products = await Product.find(query)
      .populate('seller', 'name email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({
      success: true,
      data: {
        products,
        pagination: { total, page, pages: Math.ceil(total / limit), limit },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get product by ID with seller and order stats
// @route   GET /api/admin/products-manage/:id
// @access  Private/Admin
export const getProductByIdAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const product = await Product.findById(req.params.id)
      .populate('seller', 'name email phone roles isActive warningCount blockedFeatures');

    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    // Get order stats for this product
    const orders = await Order.find({ 'items.product': product._id })
      .populate('buyer', 'name email');

    const totalSold = orders.reduce((acc, order) => {
      const item = order.items.find((i: any) => i.product.toString() === product._id.toString());
      return acc + (item ? item.quantity : 0);
    }, 0);

    res.json({
      success: true,
      data: {
        product,
        orderStats: {
          totalOrders: orders.length,
          totalSold,
          recentOrders: orders.slice(0, 10),
        },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Moderate a product (remove, make unsalable, restore)
// @route   PUT /api/admin/products-manage/:id/moderate
// @access  Private/Admin
export const moderateProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { action, reason } = req.body;
    const product = await Product.findById(req.params.id);

    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    switch (action) {
      case 'remove':
        product.status = 'rejected';
        product.isAvailable = false;
        product.rejectionReason = reason || 'Removed by admin';
        product.reviewedBy = req.user!._id;
        product.reviewedAt = new Date();
        break;

      case 'make_unsalable':
        product.isAvailable = false;
        product.reviewedBy = req.user!._id;
        product.reviewedAt = new Date();
        break;

      case 'restore':
        product.status = 'verified';
        product.isAvailable = true;
        product.rejectionReason = undefined;
        product.reviewedBy = req.user!._id;
        product.reviewedAt = new Date();
        break;

      default:
        res.status(400).json({ success: false, message: 'Invalid action' });
        return;
    }

    await product.save();
    res.json({
      success: true,
      message: `Product ${action} completed successfully`,
      data: { product },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// ==================== JOB MANAGEMENT ====================

// @desc    Get all jobs with search/filter/pagination
// @route   GET /api/admin/jobs-manage
// @access  Private/Admin
export const getAllJobsAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const search = (req.query.search as string) || '';
    const statusFilter = (req.query.status as string) || '';
    const categoryFilter = (req.query.category as string) || '';

    const query: any = {};

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }
    if (statusFilter) query.status = statusFilter;
    if (categoryFilter) query.category = { $regex: categoryFilter, $options: 'i' };

    const total = await Job.countDocuments(query);
    const jobs = await Job.find(query)
      .populate('postedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({
      success: true,
      data: {
        jobs,
        pagination: { total, page, pages: Math.ceil(total / limit), limit },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get job by ID with poster and applicants
// @route   GET /api/admin/jobs-manage/:id
// @access  Private/Admin
export const getJobByIdAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const job = await Job.findById(req.params.id)
      .populate('postedBy', 'name email phone roles');

    if (!job) {
      res.status(404).json({ success: false, message: 'Job not found' });
      return;
    }

    const applications = await JobApplication.find({ job: job._id })
      .populate('applicant', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: {
        job,
        applications,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Moderate a job (close, remove)
// @route   PUT /api/admin/jobs-manage/:id/moderate
// @access  Private/Admin
export const moderateJob = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { action } = req.body;
    const job = await Job.findById(req.params.id);

    if (!job) {
      res.status(404).json({ success: false, message: 'Job not found' });
      return;
    }

    switch (action) {
      case 'close':
        job.status = 'closed';
        break;
      case 'remove':
        await Job.findByIdAndDelete(req.params.id);
        res.json({ success: true, message: 'Job removed successfully' });
        return;
      default:
        res.status(400).json({ success: false, message: 'Invalid action' });
        return;
    }

    await job.save();
    res.json({ success: true, message: `Job ${action} completed`, data: { job } });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// ==================== FORUM MANAGEMENT ====================

// @desc    Get all forum posts with search/filter/pagination
// @route   GET /api/admin/forum-manage
// @access  Private/Admin
export const getAllForumPostsAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const search = (req.query.search as string) || '';

    const query: any = {};

    if (search) {
      query.content = { $regex: search, $options: 'i' };
    }

    const total = await ForumPost.countDocuments(query);
    const posts = await ForumPost.find(query)
      .populate('author', 'name email avatar')
      .populate('comments.user', 'name email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({
      success: true,
      data: {
        posts,
        pagination: { total, page, pages: Math.ceil(total / limit), limit },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Moderate forum post (remove post, remove comment)
// @route   PUT /api/admin/forum-manage/:id/moderate
// @access  Private/Admin
export const moderateForumPost = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { action, commentId } = req.body;

    if (action === 'remove_post') {
      await ForumPost.findByIdAndDelete(req.params.id);
      res.json({ success: true, message: 'Forum post removed successfully' });
      return;
    }

    if (action === 'remove_comment' && commentId) {
      const post = await ForumPost.findById(req.params.id);
      if (!post) {
        res.status(404).json({ success: false, message: 'Post not found' });
        return;
      }
      post.comments = post.comments.filter(
        (c: any) => c._id.toString() !== commentId
      );
      await post.save();
      res.json({ success: true, message: 'Comment removed successfully', data: { post } });
      return;
    }

    res.status(400).json({ success: false, message: 'Invalid action' });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// ==================== CONSULTANT MANAGEMENT ====================

// @desc    Get all consultants (experts) with search/filter/pagination
// @route   GET /api/admin/consultants-manage
// @access  Private/Admin
export const getAllConsultantsAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const search = (req.query.search as string) || '';

    const query: any = { roles: 'expert' };

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const total = await User.countDocuments(query);
    const consultants = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    // Get package/booking counts for each consultant
    const consultantsWithStats = await Promise.all(
      consultants.map(async (consultant) => {
        const [packageCount, bookingCount, subscriptionCount] = await Promise.all([
          ExpertPackage.countDocuments({ expert: consultant._id }),
          Booking.countDocuments({ expert: consultant._id }),
          Subscription.countDocuments({ expert: consultant._id }),
        ]);
        return {
          ...consultant.toObject(),
          stats: { packages: packageCount, bookings: bookingCount, subscriptions: subscriptionCount },
        };
      })
    );

    res.json({
      success: true,
      data: {
        consultants: consultantsWithStats,
        pagination: { total, page, pages: Math.ceil(total / limit), limit },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get consultant by ID with packages, subscriptions, bookings
// @route   GET /api/admin/consultants-manage/:id
// @access  Private/Admin
export const getConsultantByIdAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const consultant = await User.findById(req.params.id).select('-password');
    if (!consultant) {
      res.status(404).json({ success: false, message: 'Consultant not found' });
      return;
    }

    const [packages, subscriptions, bookings, consultations] = await Promise.all([
      ExpertPackage.find({ expert: consultant._id }),
      Subscription.find({ expert: consultant._id }).populate('user', 'name email').populate('package', 'title'),
      Booking.find({ expert: consultant._id }).populate('user', 'name email').populate('package', 'title').sort({ selectedDate: -1 }).limit(20),
      Consultation.find({ expert: consultant._id }).populate('farmer', 'name email').sort({ createdAt: -1 }).limit(20),
    ]);

    res.json({
      success: true,
      data: {
        consultant,
        packages,
        subscriptions,
        bookings,
        consultations,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// ==================== ORDER MANAGEMENT ====================

// @desc    Get all orders with search/filter/pagination
// @route   GET /api/admin/orders-manage
// @access  Private/Admin
export const getAllOrdersAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const search = (req.query.search as string) || '';
    const orderStatusFilter = (req.query.orderStatus as string) || '';
    const paymentStatusFilter = (req.query.paymentStatus as string) || '';

    const query: any = {};

    if (search) {
      query.$or = [
        { orderId: { $regex: search, $options: 'i' } },
      ];
    }
    if (orderStatusFilter) query.orderStatus = orderStatusFilter;
    if (paymentStatusFilter) query.paymentStatus = paymentStatusFilter;

    const total = await Order.countDocuments(query);
    const orders = await Order.find(query)
      .populate('buyer', 'name email')
      .populate('seller', 'name email')
      .populate('items.product', 'name price images')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({
      success: true,
      data: {
        orders,
        pagination: { total, page, pages: Math.ceil(total / limit), limit },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get order by ID with full details
// @route   GET /api/admin/orders-manage/:id
// @access  Private/Admin
export const getOrderByIdAdmin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('buyer', 'name email phone address')
      .populate('seller', 'name email phone')
      .populate('items.product', 'name price images category type');

    if (!order) {
      res.status(404).json({ success: false, message: 'Order not found' });
      return;
    }

    // Get payment info if exists
    const payment = await Payment.findOne({ orderId: order.orderId });

    res.json({
      success: true,
      data: {
        order,
        payment,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

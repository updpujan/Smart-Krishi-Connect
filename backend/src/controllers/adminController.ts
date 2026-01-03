import { Response } from 'express';
import User from '../models/User.js';
import RoleApplication from '../models/RoleApplication.js';
import Product from '../models/Product.js';
import Job from '../models/Job.js';
import Report from '../models/Report.js';
import { AuthRequest } from '../middleware/auth.js';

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


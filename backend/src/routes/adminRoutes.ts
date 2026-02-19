import express from 'express';
import {
    getDashboardStats,
    getAllUsers,
    getUserById,
    moderateUser,
    getAllProductsAdmin,
    getProductByIdAdmin,
    moderateProduct,
    getAllJobsAdmin,
    getJobByIdAdmin,
    moderateJob,
    getAllForumPostsAdmin,
    moderateForumPost,
    getAllConsultantsAdmin,
    getConsultantByIdAdmin,
    getAllOrdersAdmin,
    getOrderByIdAdmin,
} from '../controllers/adminController.js';
import { protect, admin } from '../middleware/auth.js';

const router = express.Router();

// Dashboard
router.get('/dashboard', protect, admin, getDashboardStats);

// User Management
router.get('/users', protect, admin, getAllUsers);
router.get('/users/:id', protect, admin, getUserById);
router.put('/users/:id/moderate', protect, admin, moderateUser);

// Product Management
router.get('/products-manage', protect, admin, getAllProductsAdmin);
router.get('/products-manage/:id', protect, admin, getProductByIdAdmin);
router.put('/products-manage/:id/moderate', protect, admin, moderateProduct);

// Job Management
router.get('/jobs-manage', protect, admin, getAllJobsAdmin);
router.get('/jobs-manage/:id', protect, admin, getJobByIdAdmin);
router.put('/jobs-manage/:id/moderate', protect, admin, moderateJob);

// Forum Management
router.get('/forum-manage', protect, admin, getAllForumPostsAdmin);
router.put('/forum-manage/:id/moderate', protect, admin, moderateForumPost);

// Consultant Management
router.get('/consultants-manage', protect, admin, getAllConsultantsAdmin);
router.get('/consultants-manage/:id', protect, admin, getConsultantByIdAdmin);

// Order Management
router.get('/orders-manage', protect, admin, getAllOrdersAdmin);
router.get('/orders-manage/:id', protect, admin, getOrderByIdAdmin);

export default router;

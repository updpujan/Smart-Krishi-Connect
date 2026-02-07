import express, { Router } from 'express';
import {
  getProducts,
  getProduct,
  getSellerProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  createReview,
  getReviews,
  getProductNameSuggestions,
  getGroupedProducts,
  getProductsByName,
  getPendingProducts,
  verifyProduct,
} from '../controllers/productController.js';
import { protect } from '../middleware/auth.js';
import { productUpload } from '../config/upload.js';

const router: Router = express.Router();

// New grouped/suggestions routes (must be before /:id to avoid conflicts)
router.get('/suggestions', getProductNameSuggestions);
router.get('/grouped', getGroupedProducts);
router.get('/by-name/:name', getProductsByName);

// Admin routes for product verification
router.get('/admin/pending', protect, getPendingProducts);
router.put('/admin/:id/review', protect, verifyProduct);

router.get('/', getProducts);
router.get('/seller/my-products', protect, getSellerProducts);
router.get('/:id', getProduct);
router.post('/', protect, productUpload.array('images', 5), createProduct);
router.put('/:id', protect, updateProduct);
router.delete('/:id', protect, deleteProduct);

// Reviews
router.post('/:id/reviews', protect, createReview);
router.get('/:id/reviews', getReviews);

export default router;


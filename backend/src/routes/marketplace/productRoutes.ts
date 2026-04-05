import express, { Router } from 'express';
import {
  getProducts,
  getProduct,
  getSellerProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  toggleDisableProduct,
  createReview,
  getReviews,
  getProductNameSuggestions,
  getGroupedProducts,
  getGroupedB2BProducts,
  getProductsByName,
  getB2BProductsByName,
  getPendingProducts,
  verifyProduct,
  createRefundRequest,
  getRefundRequests,
  handleRefundRequest,
  getMyRefundRequests,
} from '../../controllers/marketplace/productController.js';
import { protect } from '../../middleware/core-system/auth.js';
import { productUpload, refundUpload } from '../../config/upload.js';

const router: Router = express.Router();

// New grouped/suggestions routes (must be before /:id to avoid conflicts)
router.get('/suggestions', getProductNameSuggestions);
router.get('/grouped', getGroupedProducts);
router.get('/b2b/grouped', getGroupedB2BProducts);
router.get('/by-name/:name', getProductsByName);
router.get('/b2b/by-name/:name', getB2BProductsByName);

// Admin routes for product verification
router.get('/admin/pending', protect, getPendingProducts);
router.put('/admin/:id/review', protect, verifyProduct);
router.get('/admin/refund-requests', protect, getRefundRequests);
router.put('/admin/refund-requests/:id', protect, handleRefundRequest);

// Refund requests
router.post('/refund-request', protect, refundUpload.single('proofImage'), createRefundRequest);
router.get('/my-refund-requests', protect, getMyRefundRequests);

router.get('/', getProducts);
router.get('/seller/my-products', protect, getSellerProducts);
router.get('/:id', getProduct);
router.post('/', protect, productUpload.array('images', 5), createProduct);
router.put('/:id', protect, productUpload.array('images', 5), updateProduct);
router.delete('/:id', protect, deleteProduct);
router.put('/:id/toggle-disable', protect, toggleDisableProduct);

// Reviews
router.post('/:id/reviews', protect, createReview);
router.get('/:id/reviews', getReviews);

export default router;


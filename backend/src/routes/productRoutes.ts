import express, { Router } from 'express';
import {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/productController.js';
import { protect } from '../middleware/auth.js';
import { productUpload } from '../config/upload.js';

const router: Router = express.Router();

router.get('/', getProducts);
router.get('/:id', getProduct);
router.post('/', protect, productUpload.array('images', 5), createProduct);
router.put('/:id', protect, updateProduct);
router.delete('/:id', protect, deleteProduct);

export default router;

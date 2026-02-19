import express from 'express';
import {
  getPackages,
  getPackage,
  getExpertPackages,
  createPackage,
  updatePackage,
  deletePackage,
} from '../controllers/packageController.js';
import { protect, optionalAuth } from '../middleware/auth.js';
import { packageUpload } from '../config/upload.js';

const router = express.Router();

router.get('/', getPackages);
router.get('/expert/:expertId', optionalAuth, getExpertPackages);
router.get('/:id', getPackage);
router.post('/', protect, packageUpload.single('image'), createPackage);
router.put('/:id', protect, packageUpload.single('image'), updatePackage);
router.delete('/:id', protect, deletePackage);

export default router;


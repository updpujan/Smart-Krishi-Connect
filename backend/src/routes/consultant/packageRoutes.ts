import express, { Router } from 'express';
import { protect, optionalAuth } from '../../middleware/core-system/auth.js';
import {
  createPackage,
  getPackages,
  getPackage,
  getExpertPackages,
  updatePackage,
  deletePackage,
  togglePackageStatus,
} from '../../controllers/consultant/packageController.js';
import { packageUpload } from '../../config/upload.js';
import { getDurationOptions } from '../../controllers/consultant/availabilityController.js';

const router: Router = express.Router();

// Public routes
router.get('/', getPackages);
router.get('/duration-options/:expertId', protect, getDurationOptions);
router.get('/expert/:expertId', optionalAuth, getExpertPackages);
router.get('/:id', getPackage);

// Protected routes
router.post('/', protect, packageUpload.single('image'), createPackage);
router.put('/:id', protect, packageUpload.single('image'), updatePackage);
router.delete('/:id', protect, deletePackage);
router.put('/:id/toggle-status', protect, togglePackageStatus);

export default router;

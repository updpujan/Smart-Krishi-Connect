import express from 'express';
import {
  applyForRole,
  getAllApplications,
  getMyApplications,
  reviewApplication,
} from '../controllers/roleApplicationController.js';
import { protect, admin } from '../middleware/auth.js';
import { upload } from '../config/upload.js';

const router = express.Router();

router.post('/', protect, upload.array('documents', 5), applyForRole);
router.get('/my-applications', protect, getMyApplications);
router.get('/', protect, admin, getAllApplications);
router.put('/:id', protect, admin, reviewApplication);

export default router;


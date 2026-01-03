import express, { Router } from 'express';
import {
  applyForRole,
  getAllApplications,
  getMyApplications,
  reviewApplication,
} from '../controllers/roleApplicationController.js';
import { protect, admin } from '../middleware/auth.js';
import { roleUpload } from '../config/upload.js';

const router: Router = express.Router();

router.post('/', protect, roleUpload.array('documents', 5), applyForRole);
router.get('/my-applications', protect, getMyApplications);
router.get('/', protect, admin, getAllApplications);
router.put('/:id', protect, admin, reviewApplication);

export default router;

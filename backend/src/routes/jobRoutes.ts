import express from 'express';
import {
  getJobs,
  getJob,
  createJob,
  applyForJob,
  updateJob,
  deleteJob,
  getJobApplications,
  reviewJobApplication,
  getMyJobApplications,
  getMyJobs,
  getJobStats,
} from '../controllers/jobController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/', getJobs);
router.get('/my-applications', protect, getMyJobApplications);
router.get('/my-jobs', protect, getMyJobs);
router.get('/stats', protect, getJobStats);
router.get('/:id', getJob);
router.get('/:id/applications', protect, getJobApplications);
router.post('/', protect, createJob);
router.post('/:id/apply', protect, applyForJob);
router.put('/:id', protect, updateJob);
router.put('/:jobId/applications/:applicationId', protect, reviewJobApplication);
router.delete('/:id', protect, deleteJob);

export default router;

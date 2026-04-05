import express, { Router } from 'express';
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
  getMyNotifications,
  markNotificationsRead,
} from '../../controllers/jobs/jobController.js';
import { protect } from '../../middleware/core-system/auth.js';
import { jobApplicationUpload } from '../../config/upload.js';

const router: Router = express.Router();

router.get('/', getJobs);
router.get('/my-applications', protect, getMyJobApplications);
router.get('/my-jobs', protect, getMyJobs);
router.get('/stats', protect, getJobStats);
router.get('/notifications', protect, getMyNotifications);
router.put('/notifications/read', protect, markNotificationsRead);
router.get('/:id', getJob);
router.get('/:id/applications', protect, getJobApplications);
router.post('/', protect, createJob);
router.post('/:id/apply', protect, jobApplicationUpload.array('documents', 5), applyForJob);
router.put('/:id', protect, updateJob);
router.put('/:jobId/applications/:applicationId', protect, reviewJobApplication);
router.delete('/:id', protect, deleteJob);

export default router;

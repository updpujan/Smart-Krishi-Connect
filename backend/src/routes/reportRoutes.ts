import express from 'express';
import {
  createReport,
  getAllReports,
  getReport,
  updateReport,
  getMyReports,
} from '../controllers/reportController.js';
import { protect } from '../middleware/auth.js';
import { upload } from '../config/upload.js';

const router = express.Router();

router.post('/', protect, upload.array('screenshots', 5), createReport);
router.get('/my-reports', protect, getMyReports);
router.get('/', protect, getAllReports);
router.get('/:id', protect, getReport);
router.put('/:id', protect, updateReport);

export default router;


import express, { Router } from 'express';
import {
  createReport,
  getAllReports,
  getReport,
  updateReport,
  getMyReports,
} from '../../controllers/core-system/reportController.js';
import { admin, protect } from '../../middleware/core-system/auth.js';
import { reportUpload } from '../../config/upload.js';

const router: Router = express.Router();

router.post('/', protect, reportUpload.array('screenshots', 5), createReport);
router.get('/my-reports', protect, getMyReports);
router.get('/', protect, admin, getAllReports);
router.get('/:id', protect, admin, getReport);
router.put('/:id', protect, admin, updateReport);

export default router;

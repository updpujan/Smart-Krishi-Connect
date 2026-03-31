import express, { Router } from 'express';
import {
  getConsultations,
  getConsultation,
  createConsultation,
  getExperts,
  updateConsultation,
} from '../controllers/consultationController.js';
import { protect } from '../middleware/auth.js';

const router: Router = express.Router();

router.get('/experts', getExperts);
router.get('/', protect, getConsultations);
router.get('/:id', protect, getConsultation);
router.post('/', protect, createConsultation);
router.put('/:id', protect, updateConsultation);

export default router;

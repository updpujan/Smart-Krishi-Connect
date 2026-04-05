import express, { Router } from 'express';
import {
  getPackageRatings,
  createRating,
  deleteRating,
} from '../../controllers/consultant/ratingController.js';
import { protect } from '../../middleware/core-system/auth.js';

const router: Router = express.Router();

router.get('/package/:packageId', getPackageRatings);
router.post('/', protect, createRating);
router.delete('/:id', protect, deleteRating);

export default router;


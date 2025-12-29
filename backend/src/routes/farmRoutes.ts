import express from 'express';
import {
  getDashboardAnalytics,
  getFields,
  createField,
  getCrops,
  createCrop,
  getExpenses,
  createExpense,
  getRevenue,
  createRevenue,
  getWeatherRecords,
  createWeatherRecord,
} from '../controllers/farmController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.get('/dashboard', protect, getDashboardAnalytics);
router.get('/fields', protect, getFields);
router.post('/fields', protect, createField);
router.get('/crops', protect, getCrops);
router.post('/crops', protect, createCrop);
router.get('/expenses', protect, getExpenses);
router.post('/expenses', protect, createExpense);
router.get('/revenue', protect, getRevenue);
router.post('/revenue', protect, createRevenue);
router.get('/weather', protect, getWeatherRecords);
router.post('/weather', protect, createWeatherRecord);

export default router;


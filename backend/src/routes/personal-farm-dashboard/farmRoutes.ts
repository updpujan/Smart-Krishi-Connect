import express, { Router } from 'express';
import {
  getDashboardAnalytics,
  getFields,
  createField,
  updateField,
  deleteField,
  getCrops,
  createCrop,
  updateCrop,
  addCropLog,
  deleteCrop,
  getSoilTests,
  createSoilTest,
  deleteSoilTest,
  getCalendarEvents,
  createCalendarEvent,
  deleteCalendarEvent,
  getWeatherRecords,
  createWeatherRecord,
  deleteWeatherRecord,
} from '../../controllers/personal-farm-dashboard/farmController.js';
import { protect } from '../../middleware/core-system/auth.js';

const router: Router = express.Router();

router.get('/dashboard', protect, getDashboardAnalytics);
router.get('/fields', protect, getFields);
router.post('/fields', protect, createField);
router.put('/fields/:id', protect, updateField);
router.delete('/fields/:id', protect, deleteField);
router.get('/crops', protect, getCrops);
router.post('/crops', protect, createCrop);
router.put('/crops/:id', protect, updateCrop);
router.post('/crops/:id/logs', protect, addCropLog);
router.delete('/crops/:id', protect, deleteCrop);
router.get('/soil', protect, getSoilTests);
router.post('/soil', protect, createSoilTest);
router.delete('/soil/:id', protect, deleteSoilTest);
router.get('/calendar', protect, getCalendarEvents);
router.post('/calendar', protect, createCalendarEvent);
router.delete('/calendar/:id', protect, deleteCalendarEvent);
router.get('/weather', protect, getWeatherRecords);
router.post('/weather', protect, createWeatherRecord);
router.delete('/weather/:id', protect, deleteWeatherRecord);

export default router;

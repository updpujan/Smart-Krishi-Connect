import express, { Router } from 'express';
import {
    getDashboardStats,
    getAllMissedMeetings,
    rescheduleMissedMeeting,
    cancelMissedMeeting,
    completeMissedMeeting,
    getAllPaymentRequests,
    updateRefundStatus,
} from '../controllers/adminController.js';
import { applyReportingAction, getReportingDetail, getReportingFilterOptions, getReportingMeta, getReportingResults } from '../controllers/reportingController.js';
import { protect, admin } from '../middleware/auth.js';

const router: Router = express.Router();

// Dashboard
router.get('/dashboard', protect, admin, getDashboardStats);

// Global Reporting
router.get('/reporting/meta', protect, admin, getReportingMeta);
router.get('/reporting/filter-options', protect, admin, getReportingFilterOptions);
router.get('/reporting', protect, admin, getReportingResults);
router.get('/reporting/detail', protect, admin, getReportingDetail);
router.post('/reporting/action', protect, admin, applyReportingAction);

// Missed Meetings Management
router.get('/missed-meetings', protect, admin, getAllMissedMeetings);
router.put('/missed-meetings/:bookingId/reschedule', protect, admin, rescheduleMissedMeeting);
router.put('/missed-meetings/:bookingId/cancel', protect, admin, cancelMissedMeeting);
router.put('/missed-meetings/:bookingId/complete', protect, admin, completeMissedMeeting);

// Payment Requests (Withdrawals + Refunds)
router.get('/payment-requests', protect, admin, getAllPaymentRequests);
router.put('/payment-requests/refunds/:id', protect, admin, updateRefundStatus);

export default router;

import express, { Router } from 'express';
import { protect } from '../../middleware/core-system/auth.js';
import {
    getUserBookings,
    getBookingDetails,
    getExpertMeetings,
    startMeeting,
    endMeeting,
    postponeMeeting,
    requestPostpone,
    handlePostponeRequest,
} from '../../controllers/consultant/bookingController.js';

const router: Router = express.Router();

// User booking routes
router.get('/my', protect, getUserBookings);

// Expert meeting management routes
router.get('/expert/meetings', protect, getExpertMeetings);

// Meeting lifecycle
router.put('/:id/start-meeting', protect, startMeeting);
router.put('/:id/end-meeting', protect, endMeeting);

// Postponement
router.put('/:id/postpone', protect, postponeMeeting);
router.put('/:id/request-postpone', protect, requestPostpone);
router.put('/:id/handle-postpone/:entryId', protect, handlePostponeRequest);

// Single booking detail (must be last due to :id param)
router.get('/:id', protect, getBookingDetails);

export default router;

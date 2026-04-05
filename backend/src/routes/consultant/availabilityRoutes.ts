import express, { Router } from 'express';
import {
    setAvailability,
    getMyAvailability,
    getExpertAvailability,
    getExpertAvailabilityWithBookings,
    getMyBookings,
} from '../../controllers/consultant/availabilityController.js';
import { protect } from '../../middleware/core-system/auth.js';

const router: Router = express.Router();

router.post('/', protect, setAvailability);
router.get('/my', protect, getMyAvailability);
router.get('/my/bookings', protect, getMyBookings);
router.get('/:expertId', getExpertAvailability);
router.get('/:expertId/slots', getExpertAvailabilityWithBookings);

export default router;

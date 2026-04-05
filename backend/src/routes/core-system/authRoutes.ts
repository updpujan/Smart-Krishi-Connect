import express from 'express';
import {
  register,
  registerAdmin,
  login,
  verifyEmail,
  forgotPassword,
  resetPassword,
  getMe,
  updateProfile,
  addPaymentMethod,
  deletePaymentMethod,
} from '../../controllers/core-system/authController.js';
import { protect } from '../../middleware/core-system/auth.js';
import { avatarUpload } from '../../config/upload.js';

const router: express.Router = express.Router();

router.post('/register', register);
router.post('/admin/register', registerAdmin);
router.post('/login', login);
router.get('/verify-email', verifyEmail);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.get('/me', protect, getMe);
router.put('/profile', protect, avatarUpload.single('avatar'), updateProfile);
router.post('/payment-methods', protect, addPaymentMethod);
router.delete('/payment-methods/:methodId', protect, deletePaymentMethod);

export default router;

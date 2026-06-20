import { createHash, randomBytes } from 'crypto';
import { Request, Response } from 'express';
import User, { IUser } from '../../models/core-system/User.js';
import { generateToken } from '../../utils/generateToken.js';
import { sendEmail } from '../../utils/sendEmail.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';

const EMAIL_VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const EMAILJS_VERIFICATION_TEMPLATE_ID = process.env.EMAILJS_VERIFICATION_TEMPLATE_ID;
const EMAILJS_PASSWORD_RESET_TEMPLATE_ID = process.env.EMAILJS_PASSWORD_RESET_TEMPLATE_ID;

interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  phone?: string;
  address?: string;
  location?: {
    latitude?: number;
    longitude?: number;
    name?: string;
    city?: string;
    district?: string;
  };
  role: 'user' | 'admin';
}

const normalizeEmail = (email: string): string => email.trim().toLowerCase();
const normalizePhone = (phone?: string): string => (typeof phone === 'string' ? phone.trim() : '');

const hashToken = (token: string): string => {
  return createHash('sha256').update(token).digest('hex');
};

const getFrontendUrl = (): string => process.env.FRONTEND_URL || 'http://localhost:3000';

const buildAuthUserData = (user: IUser) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  roles: user.roles,
  isVerified: user.isVerified,
});

// Create a secure verification token and store only its hash in the database.
const createEmailVerificationToken = (user: IUser): string => {
  const token = randomBytes(32).toString('hex');
  user.emailVerificationToken = hashToken(token);
  user.emailVerificationExpires = new Date(Date.now() + EMAIL_VERIFICATION_TOKEN_TTL_MS);
  return token;
};

// Create a short-lived reset token so password resets expire automatically.
const createPasswordResetToken = (user: IUser): string => {
  const token = randomBytes(32).toString('hex');
  user.passwordResetToken = hashToken(token);
  user.passwordResetExpires = new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MS);
  return token;
};

const sendVerificationEmail = async (user: IUser, token: string): Promise<void> => {
  if (!EMAILJS_VERIFICATION_TEMPLATE_ID) {
    throw new Error('EMAILJS_VERIFICATION_TEMPLATE_ID is not configured');
  }

  const verificationUrl = `${getFrontendUrl()}/verify-email?token=${token}`;

  await sendEmail({
    templateId: EMAILJS_VERIFICATION_TEMPLATE_ID,
    templateParams: {
      email: user.email,
      link: verificationUrl,
    },
  });
};

const sendPasswordResetEmail = async (user: IUser, token: string): Promise<void> => {
  if (!EMAILJS_PASSWORD_RESET_TEMPLATE_ID) {
    throw new Error('EMAILJS_PASSWORD_RESET_TEMPLATE_ID is not configured');
  }

  const resetUrl = `${getFrontendUrl()}/reset-password?token=${token}`;

  await sendEmail({
    templateId: EMAILJS_PASSWORD_RESET_TEMPLATE_ID,
    templateParams: {
      email: user.email,
      link: resetUrl,
    },
  });
};

const createUserAndSendVerification = async (payload: RegisterPayload): Promise<IUser> => {
  const user = new User(payload);
  const verificationToken = createEmailVerificationToken(user);

  await user.save();

  try {
    await sendVerificationEmail(user, verificationToken);
    return user;
  } catch (error) {
    await User.findByIdAndDelete(user._id);
    throw error;
  }
};

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, phone, address, location } = req.body;

    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !name.trim() ||
      !email.trim() ||
      !password.trim()
    ) {
      res.status(400).json({
        success: false,
        message: 'Name, email, and password are required',
      });
      return;
    }

    const normalizedEmail = normalizeEmail(email);
    const normalizedPhone = normalizePhone(phone);
    const userExists = await User.findOne({ email: normalizedEmail });

    if (userExists) {
      res.status(400).json({
        success: false,
        message: 'User already exists',
      });
      return;
    }

    if (normalizedPhone) {
      const bannedPhoneUser = await User.findOne({
        phone: normalizedPhone,
        isActive: false,
      });

      if (bannedPhoneUser) {
        res.status(403).json({
          success: false,
          message: 'This phone number is blocked from creating a new account',
        });
        return;
      }
    }

    const user = await createUserAndSendVerification({
      name,
      email: normalizedEmail,
      password,
      phone: normalizedPhone || undefined,
      address,
      location,
      role: 'user',
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful. Please check your email to verify your account.',
      data: buildAuthUserData(user),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Register admin
// @route   POST /api/auth/admin/register
// @access  Public
export const registerAdmin = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, phone, address } = req.body;

    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !name.trim() ||
      !email.trim() ||
      !password.trim()
    ) {
      res.status(400).json({
        success: false,
        message: 'Name, email, and password are required',
      });
      return;
    }

    const normalizedEmail = normalizeEmail(email);
    const normalizedPhone = normalizePhone(phone);
    const userExists = await User.findOne({ email: normalizedEmail });

    if (userExists) {
      res.status(400).json({
        success: false,
        message: 'User already exists',
      });
      return;
    }

    if (normalizedPhone) {
      const bannedPhoneUser = await User.findOne({
        phone: normalizedPhone,
        isActive: false,
      });

      if (bannedPhoneUser) {
        res.status(403).json({
          success: false,
          message: 'This phone number is blocked from creating a new account',
        });
        return;
      }
    }

    const user = await createUserAndSendVerification({
      name,
      email: normalizedEmail,
      password,
      phone: normalizedPhone || undefined,
      address,
      role: 'admin',
    });

    res.status(201).json({
      success: true,
      message: 'Admin registration successful. Please check your email to verify your account.',
      data: buildAuthUserData(user),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Login user/admin
// @route   POST /api/auth/login
// @access  Public
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password.trim()) {
      res.status(400).json({
        success: false,
        message: 'Email and password are required',
      });
      return;
    }

    const normalizedEmail = normalizeEmail(email);
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({
        success: false,
        message: 'This account has been permanently banned',
      });
      return;
    }

    if (user.suspendedUntil && new Date(user.suspendedUntil) > new Date()) {
      res.status(403).json({
        success: false,
        message: `This account is suspended until ${new Date(user.suspendedUntil).toLocaleString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })}`,
      });
      return;
    }

    if (!user.isVerified) {
      res.status(403).json({
        success: false,
        message: 'Email not verified. Please verify your email before logging in.',
      });
      return;
    }

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        ...buildAuthUserData(user),
        token: generateToken(user._id.toString()),
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Verify a user's email address
// @route   GET /api/auth/verify-email
// @access  Public
export const verifyEmail = async (req: Request, res: Response): Promise<void> => {
  try {
    const { token } = req.query;

    if (typeof token !== 'string' || !token) {
      res.status(400).json({
        success: false,
        message: 'Verification token is required',
      });
      return;
    }

    const user = await User.findOne({
      emailVerificationToken: hashToken(token),
      emailVerificationExpires: { $gt: new Date() },
    }).select('+emailVerificationToken +emailVerificationExpires');

    if (!user) {
      res.status(400).json({
        success: false,
        message: 'Verification link is invalid or has expired',
      });
      return;
    }

    user.isVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;
    await user.save({ validateBeforeSave: false });

    res.json({
      success: true,
      message: 'Email verified successfully. You can now log in.',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Send a password reset link
// @route   POST /api/auth/forgot-password
// @access  Public
export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body;

    if (typeof email !== 'string' || !email.trim()) {
      res.status(400).json({
        success: false,
        message: 'Email is required',
      });
      return;
    }

    const normalizedEmail = normalizeEmail(email);
    const user = await User.findOne({ email: normalizedEmail });
    const successMessage = 'Reset password link sent.';

    if (!user) {
      res.json({
        success: true,
        message: successMessage,
      });
      return;
    }

    const resetToken = createPasswordResetToken(user);
    await user.save({ validateBeforeSave: false });

    try {
      await sendPasswordResetEmail(user, resetToken);
    } catch (error) {
      user.passwordResetToken = undefined;
      user.passwordResetExpires = undefined;
      await user.save({ validateBeforeSave: false });
      throw error;
    }

    res.json({
      success: true,
      message: successMessage,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Reset a user's password
// @route   POST /api/auth/reset-password
// @access  Public
export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { token, password } = req.body;

    if (typeof token !== 'string' || typeof password !== 'string' || !token.trim() || !password.trim()) {
      res.status(400).json({
        success: false,
        message: 'Token and new password are required',
      });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long',
      });
      return;
    }

    const user = await User.findOne({
      passwordResetToken: hashToken(token),
      passwordResetExpires: { $gt: new Date() },
    }).select('+passwordResetToken +passwordResetExpires');

    if (!user) {
      res.status(400).json({
        success: false,
        message: 'Password reset link is invalid or has expired',
      });
      return;
    }

    user.password = password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    res.json({
      success: true,
      message: 'Password updated successfully. You can now log in.',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user?._id);
    res.json({
      success: true,
      data: user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
export const updateProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const fieldsToUpdate: any = {};

    if (req.body.name) fieldsToUpdate.name = req.body.name;
    if (req.body.phone) fieldsToUpdate.phone = req.body.phone;
    if (req.body.address) fieldsToUpdate.address = req.body.address;
    if (req.body.location) fieldsToUpdate.location = req.body.location;
    if (req.body.organizationName) fieldsToUpdate.organizationName = req.body.organizationName;
    if (req.body.expertise) fieldsToUpdate.expertise = req.body.expertise;
    if (req.body.avatar) fieldsToUpdate.avatar = req.body.avatar;
    if ((req as any).file) fieldsToUpdate.avatar = (req as any).file.path.replace(/\\/g, '/');
    if (req.body.deliveryAddress !== undefined) fieldsToUpdate.deliveryAddress = req.body.deliveryAddress;

    const user = await User.findByIdAndUpdate(req.user?._id, fieldsToUpdate, {
      new: true,
      runValidators: true,
    });

    res.json({
      success: true,
      data: user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Add a payment method
// @route   POST /api/auth/payment-methods
// @access  Private
export const addPaymentMethod = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { type, label, holderName, accountNumber, bankName, branchName, phoneNumber, additionalInfo } = req.body;

    if (!type || !holderName) {
      res.status(400).json({ success: false, message: 'type and holderName are required' });
      return;
    }

    const resolvedLabel = (typeof label === 'string' && label.trim().length > 0)
      ? label.trim()
      : `${type.charAt(0).toUpperCase() + type.slice(1)} Method`;

    const user = await User.findByIdAndUpdate(
      req.user?._id,
      {
        $push: {
          paymentMethods: {
            type,
            label: resolvedLabel,
            holderName,
            accountNumber,
            bankName,
            branchName,
            phoneNumber,
            additionalInfo,
          },
        },
      },
      { new: true, runValidators: true }
    );

    res.json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Delete a payment method
// @route   DELETE /api/auth/payment-methods/:methodId
// @access  Private
export const deletePaymentMethod = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user?._id,
      { $pull: { paymentMethods: { _id: req.params.methodId } } },
      { new: true }
    );

    res.json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

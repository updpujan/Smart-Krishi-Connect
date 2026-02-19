import mongoose, { Document, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';

export interface IModerationEntry {
  action: 'warning' | 'block_feature' | 'unblock_feature' | 'suspend' | 'unsuspend' | 'ban' | 'unban';
  reason: string;
  details?: string; // e.g. which feature was blocked
  performedBy: mongoose.Types.ObjectId;
  date: Date;
}

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  phone?: string;
  address?: string;
  location?: {
    latitude?: number;
    longitude?: number;
    city?: string;
    district?: string;
  };
  role: 'user' | 'admin';
  roles: ('farmer' | 'organization' | 'expert')[];
  isPremium: boolean;
  premiumExpiry?: Date;
  avatar?: string;
  organizationName?: string;
  expertise?: string[];
  isVerified: boolean;
  isActive: boolean;
  // Moderation fields
  suspendedUntil?: Date;
  warningCount: number;
  blockedFeatures: string[];
  moderationHistory: IModerationEntry[];
  comparePassword(enteredPassword: string): Promise<boolean>;
}

const moderationEntrySchema = new Schema({
  action: {
    type: String,
    enum: ['warning', 'block_feature', 'unblock_feature', 'suspend', 'unsuspend', 'ban', 'unban'],
    required: true,
  },
  reason: { type: String, required: true },
  details: String,
  performedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: Date, default: Date.now },
}, { _id: false });

const userSchema = new Schema<IUser>({
  name: {
    type: String,
    required: [true, 'Please provide a name'],
    trim: true,
  },
  email: {
    type: String,
    required: [true, 'Please provide an email'],
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: [true, 'Please provide a password'],
    minlength: 6,
    select: false,
  },
  phone: {
    type: String,
    trim: true,
  },
  address: {
    type: String,
    trim: true,
  },
  location: {
    latitude: Number,
    longitude: Number,
    city: String,
    district: String,
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user',
  },
  roles: {
    type: [String],
    enum: ['farmer', 'organization', 'expert'],
    default: [],
  },
  isPremium: {
    type: Boolean,
    default: false,
  },
  premiumExpiry: Date,
  avatar: {
    type: String,
    default: '',
  },
  organizationName: {
    type: String,
    trim: true,
  },
  expertise: {
    type: [String],
    default: [],
  },
  isVerified: {
    type: Boolean,
    default: false,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  // Moderation fields
  suspendedUntil: {
    type: Date,
    default: null,
  },
  warningCount: {
    type: Number,
    default: 0,
  },
  blockedFeatures: {
    type: [String],
    default: [],
  },
  moderationHistory: {
    type: [moderationEntrySchema],
    default: [],
  },
}, {
  timestamps: true,
});

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function (enteredPassword: string): Promise<boolean> {
  return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model<IUser>('User', userSchema);

export default User;


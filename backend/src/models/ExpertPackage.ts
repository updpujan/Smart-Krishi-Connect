import mongoose, { Document, Schema } from 'mongoose';

export interface IExpertPackage extends Document {
  expert: mongoose.Types.ObjectId;
  title: string;
  description: string;
  price: number;
  currency: string;
  duration: number; // Duration in days (e.g., 30 for monthly)
  expertise: string[]; // Areas of expertise
  isActive: boolean;
  averageRating?: number;
  totalRatings?: number;
  createdAt: Date;
  updatedAt: Date;
}

const expertPackageSchema = new Schema<IExpertPackage>({
  expert: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  title: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    required: true,
  },
  price: {
    type: Number,
    required: true,
    min: 0,
  },
  currency: {
    type: String,
    default: 'NPR',
  },
  duration: {
    type: Number,
    required: true,
    min: 1,
    default: 30, // Default 30 days (monthly)
  },
  expertise: [{
    type: String,
    trim: true,
  }],
  isActive: {
    type: Boolean,
    default: true,
  },
  averageRating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5,
  },
  totalRatings: {
    type: Number,
    default: 0,
  },
}, {
  timestamps: true,
});

const ExpertPackage = mongoose.model<IExpertPackage>('ExpertPackage', expertPackageSchema);

export default ExpertPackage;


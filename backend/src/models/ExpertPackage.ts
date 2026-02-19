import mongoose, { Document, Schema } from 'mongoose';

export interface IExpertPackage extends Document {
  expert: mongoose.Types.ObjectId;
  title: string;
  description: string;
  price: number;
  currency: string;
  duration: number; // Duration in hours (e.g., 1 for 1 hour consultation)
  expertise: string[]; // Areas of expertise
  image?: string;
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
    default: 'NRS',
  },
  duration: {
    type: Number,
    required: true,
    min: 1,
    default: 1, // Default 1 hour
  },
  image: {
    type: String,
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


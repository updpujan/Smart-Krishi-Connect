import mongoose, { Document, Schema } from 'mongoose';

export interface IPackageRating extends Document {
  package: mongoose.Types.ObjectId;
  user: mongoose.Types.ObjectId;
  expert: mongoose.Types.ObjectId;
  rating: number; // 1-5
  comment?: string;
  createdAt: Date;
  updatedAt: Date;
}

const packageRatingSchema = new Schema<IPackageRating>({
  package: {
    type: Schema.Types.ObjectId,
    ref: 'ExpertPackage',
    required: true,
  },
  user: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  expert: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
  },
  comment: {
    type: String,
    trim: true,
  },
}, {
  timestamps: true,
});

// Ensure one rating per user per package
packageRatingSchema.index({ package: 1, user: 1 }, { unique: true });

const PackageRating = mongoose.model<IPackageRating>('PackageRating', packageRatingSchema);

export default PackageRating;


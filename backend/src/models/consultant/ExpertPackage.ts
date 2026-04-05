import mongoose, { Document, Schema } from 'mongoose';

export interface ICustomField {
  topic: string;
  description: string;
}

export interface IExpertPackage extends Document {
  expert: mongoose.Types.ObjectId;
  title: string;
  description: string;
  price: number;
  currency: string;
  duration: number; // Duration in hours (e.g., 1 for 1 hour consultation)
  expertise: string[]; // Areas of expertise
  image?: string;
  status: 'active' | 'disabled' | 'deleted';
  isActive: boolean; // virtual
  customFields: ICustomField[];
  serviceCharge: number; // Rs.10 (Khalti/wallet) + 1% of price
  finalPrice: number; // price + serviceCharge
  averageRating?: number;
  totalRatings?: number;
  disabledBy?: mongoose.Types.ObjectId;
  disabledAt?: Date;
  disabledReason?: string;
  deletedBy?: mongoose.Types.ObjectId;
  deletedAt?: Date;
  deletionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const customFieldSchema = new Schema<ICustomField>({
  topic: { type: String, required: true, trim: true },
  description: { type: String, required: true },
}, { _id: false });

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
  status: {
    type: String,
    enum: ['active', 'disabled', 'deleted'],
    default: 'active',
  },
  customFields: [customFieldSchema],
  serviceCharge: {
    type: Number,
    default: 0,
  },
  finalPrice: {
    type: Number,
    default: 0,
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
  disabledBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
  },
  disabledAt: {
    type: Date,
  },
  disabledReason: {
    type: String,
    trim: true,
  },
  deletedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
  },
  deletedAt: {
    type: Date,
  },
  deletionReason: {
    type: String,
    trim: true,
  },
}, {
  timestamps: true,
});

// Backward compatibility: isActive virtual getter
expertPackageSchema.virtual('isActive').get(function (this: IExpertPackage) {
  return this.status === 'active';
});

// Auto-calculate serviceCharge and finalPrice before save
// Formula: serviceCharge = Rs.10 (Khalti/wallet charge) + 1% of price
// Example: price=10 → serviceCharge = 10 + (10 * 0.01) = 10.1 → finalPrice = 20.1
expertPackageSchema.pre('save', function (next) {
  if (this.isModified('price')) {
    this.serviceCharge = Number((10 + this.price * 0.01).toFixed(2));
    this.finalPrice = Number((this.price + this.serviceCharge).toFixed(2));
  }
  next();
});

expertPackageSchema.set('toJSON', { virtuals: true });
expertPackageSchema.set('toObject', { virtuals: true });

const ExpertPackage = mongoose.model<IExpertPackage>('ExpertPackage', expertPackageSchema);

export default ExpertPackage;

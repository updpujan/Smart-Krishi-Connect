import mongoose, { Document, Schema } from 'mongoose';

export interface IProduct extends Document {
  name: string;
  description: string;
  price: number;
  category: 'seeds' | 'fertilizers' | 'pesticides' | 'equipment' | 'machinery' | 'other';
  type: 'B2B' | 'B2C' | 'rental';
  images: string[];
  seller: mongoose.Types.ObjectId;
  sellerType: 'farmer' | 'organization';
  quantity?: number;
  unit?: string;
  location?: {
    city?: string;
    district?: string;
  };
  rentalInfo?: {
    pricePerHour?: number;
    pricePerDay?: number;
    availability?: boolean;
  };
  priceB2B?: number;
  minQuantityB2B?: number;
  isAvailable: boolean;
  averageRating: number;
  numReviews: number;
  status: 'pending' | 'verified' | 'rejected';
  rejectionReason?: string;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
}

const productSchema = new Schema<IProduct>({
  name: {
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
  },
  category: {
    type: String,
    enum: ['seeds', 'fertilizers', 'pesticides', 'equipment', 'machinery', 'other'],
    required: true,
  },
  type: {
    type: String,
    enum: ['B2B', 'B2C', 'rental'],
    required: true,
  },
  images: {
    type: [String],
    default: [],
  },
  seller: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  sellerType: {
    type: String,
    enum: ['farmer', 'organization'],
    required: true,
  },
  quantity: Number,
  unit: String,
  location: {
    city: String,
    district: String,
  },
  rentalInfo: {
    pricePerHour: Number,
    pricePerDay: Number,
    availability: Boolean,
  },
  priceB2B: Number,
  minQuantityB2B: Number,
  isAvailable: {
    type: Boolean,
    default: true,
  },
  averageRating: {
    type: Number,
    default: 0,
  },
  numReviews: {
    type: Number,
    default: 0,
  },
  status: {
    type: String,
    enum: ['pending', 'verified', 'rejected'],
    default: 'pending',
  },
  rejectionReason: {
    type: String,
  },
  reviewedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
  },
  reviewedAt: {
    type: Date,
  },
}, {
  timestamps: true,
});

const Product = mongoose.model<IProduct>('Product', productSchema);

export default Product;


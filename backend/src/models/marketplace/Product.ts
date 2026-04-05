import mongoose, { Document, Schema } from 'mongoose';

export interface IProduct extends Document {
  name: string;
  description: string;
  price: number;
  category: 'seeds' | 'fertilizers' | 'pesticides_crop_protection' | 'farm_machinery' | 'farm_equipment' | 'fruits' | 'vegetables' | 'grains_cereals' | 'pulses_oilseeds' | 'spices_herbs' | 'other';
  customCategory?: string;
  type: 'B2B' | 'B2C';
  images: string[];
  seller: mongoose.Types.ObjectId;
  sellerType: 'farmer' | 'organization';
  quantity?: number;
  unit?: string;
  priceB2B?: number;
  minQuantityB2B?: number;
  isAvailable: boolean;
  isDisabled: boolean;       // Vendor can disable — hides from market but visible in inventory
  isDeleted: boolean;        // Vendor soft-delete — hidden from vendor, visible to admin as deleted
  isRefundable: boolean;     // Whether buyer can request refund within 3 days of delivery
  averageRating: number;
  numReviews: number;
  status: 'pending' | 'verified' | 'rejected';
  rejectionReason?: string;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  serviceCharge: number;
  finalPrice: number;
  disabledBy?: mongoose.Types.ObjectId;
  disabledAt?: Date;
  disabledReason?: string;
  deletedBy?: mongoose.Types.ObjectId;
  deletedAt?: Date;
  deletionReason?: string;
  pendingReason?: 'new' | 'edit' | 'restock';
  previousValues?: object;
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
    enum: ['seeds', 'fertilizers', 'pesticides_crop_protection', 'farm_machinery', 'farm_equipment', 'fruits', 'vegetables', 'grains_cereals', 'pulses_oilseeds', 'spices_herbs', 'other'],
    required: true,
  },
  customCategory: {
    type: String,
    trim: true,
  },
  type: {
    type: String,
    enum: ['B2B', 'B2C'],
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
  priceB2B: Number,
  minQuantityB2B: Number,
  isAvailable: {
    type: Boolean,
    default: true,
  },
  isDisabled: {
    type: Boolean,
    default: false,
  },
  isDeleted: {
    type: Boolean,
    default: false,
  },
  isRefundable: {
    type: Boolean,
    default: false,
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
  serviceCharge: {
    type: Number,
    default: 0,
  },
  finalPrice: {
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
  pendingReason: {
    type: String,
    enum: ['new', 'edit', 'restock'],
    default: 'new',
  },
  previousValues: {
    type: Schema.Types.Mixed,
  },
}, {
  timestamps: true,
});

// Calculate service charge (0.5% of price + Rs. 5) and final price
// Service charge is added to the product price for the final amount customer pays
// But vendor receives only the base price
productSchema.pre('save', function (next) {
  if (this.isModified('price')) {
    const basePrice = this.price;
    this.serviceCharge = Math.round((basePrice * 0.005 + 5) * 100) / 100; // Round to 2 decimal places
    this.finalPrice = basePrice + this.serviceCharge;
  }
  next();
});

const Product = mongoose.model<IProduct>('Product', productSchema);

export default Product;

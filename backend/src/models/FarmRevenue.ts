import mongoose, { Document, Schema } from 'mongoose';

export interface IFarmRevenue extends Document {
  farmer: mongoose.Types.ObjectId;
  source: 'crop_sale' | 'product_sale' | 'service' | 'other';
  description: string;
  amount: number;
  currency: string;
  date: Date;
  crop?: mongoose.Types.ObjectId;
  product?: mongoose.Types.ObjectId;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const farmRevenueSchema = new Schema<IFarmRevenue>({
  farmer: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  source: {
    type: String,
    enum: ['crop_sale', 'product_sale', 'service', 'other'],
    required: true,
  },
  description: {
    type: String,
    required: true,
    trim: true,
  },
  amount: {
    type: Number,
    required: true,
    min: 0,
  },
  currency: {
    type: String,
    default: 'NPR',
  },
  date: {
    type: Date,
    required: true,
  },
  crop: {
    type: Schema.Types.ObjectId,
    ref: 'Crop',
  },
  product: {
    type: Schema.Types.ObjectId,
    ref: 'Product',
  },
  notes: {
    type: String,
  },
}, {
  timestamps: true,
});

const FarmRevenue = mongoose.model<IFarmRevenue>('FarmRevenue', farmRevenueSchema);

export default FarmRevenue;


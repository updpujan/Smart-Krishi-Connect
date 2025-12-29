import mongoose, { Document, Schema } from 'mongoose';

export interface IFarmExpense extends Document {
  farmer: mongoose.Types.ObjectId;
  category: 'seeds' | 'fertilizer' | 'pesticide' | 'labor' | 'equipment' | 'irrigation' | 'fuel' | 'other';
  description: string;
  amount: number;
  currency: string;
  date: Date;
  field?: mongoose.Types.ObjectId;
  crop?: mongoose.Types.ObjectId;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const farmExpenseSchema = new Schema<IFarmExpense>({
  farmer: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  category: {
    type: String,
    enum: ['seeds', 'fertilizer', 'pesticide', 'labor', 'equipment', 'irrigation', 'fuel', 'other'],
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
  field: {
    type: Schema.Types.ObjectId,
    ref: 'Field',
  },
  crop: {
    type: Schema.Types.ObjectId,
    ref: 'Crop',
  },
  notes: {
    type: String,
  },
}, {
  timestamps: true,
});

const FarmExpense = mongoose.model<IFarmExpense>('FarmExpense', farmExpenseSchema);

export default FarmExpense;


import mongoose, { Document, Schema } from 'mongoose';

export interface ISoilTest extends Document {
  farmer: mongoose.Types.ObjectId;
  field?: mongoose.Types.ObjectId;
  testDate: Date;
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  ph: number;
  organicMatter?: number;
  moisture?: number;
  recommendations?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const soilTestSchema = new Schema<ISoilTest>({
  farmer: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  field: {
    type: Schema.Types.ObjectId,
    ref: 'Field',
  },
  testDate: {
    type: Date,
    required: true,
  },
  nitrogen: {
    type: Number,
    required: true,
    min: 0,
  },
  phosphorus: {
    type: Number,
    required: true,
    min: 0,
  },
  potassium: {
    type: Number,
    required: true,
    min: 0,
  },
  ph: {
    type: Number,
    required: true,
    min: 0,
    max: 14,
  },
  organicMatter: {
    type: Number,
    min: 0,
  },
  moisture: {
    type: Number,
    min: 0,
  },
  recommendations: {
    type: String,
    trim: true,
  },
  notes: {
    type: String,
    trim: true,
  },
}, {
  timestamps: true,
});

soilTestSchema.index({ farmer: 1, testDate: -1 });

const SoilTest = mongoose.model<ISoilTest>('SoilTest', soilTestSchema);

export default SoilTest;

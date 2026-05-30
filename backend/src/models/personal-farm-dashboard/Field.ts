import mongoose, { Document, Schema } from 'mongoose';

export interface IField extends Document {
  farmer: mongoose.Types.ObjectId;
  name: string;
  area: number; // in hectares or acres
  unit: 'hectares' | 'acres';
  location?: {
    latitude?: number;
    longitude?: number;
    name?: string;
    address?: string;
  };
  soilType?: string;
  irrigationType?: 'rainfed' | 'irrigated' | 'drip' | 'sprinkler';
  notes?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const fieldSchema = new Schema<IField>({
  farmer: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  area: {
    type: Number,
    required: true,
    min: 0,
  },
  unit: {
    type: String,
    enum: ['hectares', 'acres'],
    default: 'hectares',
  },
  location: {
    latitude: Number,
    longitude: Number,
    name: String,
    address: String,
  },
  soilType: {
    type: String,
    trim: true,
  },
  irrigationType: {
    type: String,
    enum: ['rainfed', 'irrigated', 'drip', 'sprinkler'],
  },
  notes: {
    type: String,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

const Field = mongoose.model<IField>('Field', fieldSchema);

export default Field;

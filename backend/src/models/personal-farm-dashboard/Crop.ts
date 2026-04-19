import mongoose, { Document, Schema } from 'mongoose';

export interface ICropLog {
  entry: string;
  loggedAt: Date;
  createdAt: Date;
}

export interface ICrop extends Document {
  farmer: mongoose.Types.ObjectId;
  name: string;
  variety?: string;
  field: mongoose.Types.ObjectId;
  plantingDate: Date;
  expectedHarvestDate?: Date;
  actualHarvestDate?: Date;
  area: number; // in hectares or acres
  unit: 'hectares' | 'acres';
  status: 'planted' | 'growing' | 'harvesting' | 'harvested' | 'failed';
  yield?: number; // in kg or tons
  yieldUnit?: 'kg' | 'tons';
  notes?: string;
  logs: ICropLog[];
  createdAt: Date;
  updatedAt: Date;
}

const cropLogSchema = new Schema<ICropLog>({
  entry: {
    type: String,
    required: true,
    trim: true,
  },
  loggedAt: {
    type: Date,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
}, {
  _id: true,
});

const cropSchema = new Schema<ICrop>({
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
  variety: {
    type: String,
    trim: true,
  },
  field: {
    type: Schema.Types.ObjectId,
    ref: 'Field',
    required: true,
  },
  plantingDate: {
    type: Date,
    required: true,
  },
  expectedHarvestDate: Date,
  actualHarvestDate: Date,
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
  status: {
    type: String,
    enum: ['planted', 'growing', 'harvesting', 'harvested', 'failed'],
    default: 'planted',
  },
  yield: {
    type: Number,
    min: 0,
  },
  yieldUnit: {
    type: String,
    enum: ['kg', 'tons'],
  },
  notes: {
    type: String,
  },
  logs: {
    type: [cropLogSchema],
    default: [],
  },
}, {
  timestamps: true,
});

const Crop = mongoose.model<ICrop>('Crop', cropSchema);

export default Crop;

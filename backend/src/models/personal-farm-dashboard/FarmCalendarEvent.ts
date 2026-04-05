import mongoose, { Document, Schema } from 'mongoose';

export type FarmCalendarEventType =
  | 'planting'
  | 'harvesting'
  | 'irrigation'
  | 'fertilizing'
  | 'spraying'
  | 'maintenance'
  | 'other';

export interface IFarmCalendarEvent extends Document {
  farmer: mongoose.Types.ObjectId;
  title: string;
  date: string;
  type: FarmCalendarEventType;
  notes?: string;
  field?: string;
  createdAt: Date;
  updatedAt: Date;
}

const farmCalendarEventSchema = new Schema<IFarmCalendarEvent>({
  farmer: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  title: {
    type: String,
    required: true,
    trim: true,
  },
  date: {
    type: String,
    required: true,
    match: /^\d{4}-\d{2}-\d{2}$/,
  },
  type: {
    type: String,
    required: true,
    enum: ['planting', 'harvesting', 'irrigation', 'fertilizing', 'spraying', 'maintenance', 'other'],
  },
  notes: {
    type: String,
    trim: true,
  },
  field: {
    type: String,
    trim: true,
  },
}, {
  timestamps: true,
});

farmCalendarEventSchema.index({ farmer: 1, date: 1 });

const FarmCalendarEvent = mongoose.model<IFarmCalendarEvent>('FarmCalendarEvent', farmCalendarEventSchema);

export default FarmCalendarEvent;

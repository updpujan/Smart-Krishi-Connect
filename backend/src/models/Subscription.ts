import mongoose, { Document, Schema } from 'mongoose';

export interface ISubscription extends Document {
  package: mongoose.Types.ObjectId;
  user: mongoose.Types.ObjectId;
  expert: mongoose.Types.ObjectId;
  startDate: Date;
  endDate: Date;
  isActive: boolean;
  paymentStatus: 'pending' | 'completed' | 'failed' | 'refunded';
  paymentDate?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionSchema = new Schema<ISubscription>({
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
  startDate: {
    type: Date,
    required: true,
    default: Date.now,
  },
  endDate: {
    type: Date,
    required: true,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'refunded'],
    default: 'pending',
  },
  paymentDate: Date,
}, {
  timestamps: true,
});

// Index for efficient queries
subscriptionSchema.index({ user: 1, expert: 1, isActive: 1 });
subscriptionSchema.index({ endDate: 1, isActive: 1 });

const Subscription = mongoose.model<ISubscription>('Subscription', subscriptionSchema);

export default Subscription;


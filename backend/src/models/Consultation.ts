import mongoose, { Document, Schema } from 'mongoose';

export interface IConsultation extends Document {
  expert: mongoose.Types.ObjectId;
  farmer: mongoose.Types.ObjectId;
  subject: string;
  description: string;
  status: 'pending' | 'accepted' | 'completed' | 'cancelled';
  messages?: Array<{
    sender: mongoose.Types.ObjectId;
    message: string;
    timestamp: Date;
  }>;
  scheduledAt?: Date;
}

const consultationSchema = new Schema<IConsultation>({
  expert: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  farmer: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  subject: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: true,
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'completed', 'cancelled'],
    default: 'pending',
  },
  messages: [{
    sender: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    message: String,
    timestamp: {
      type: Date,
      default: Date.now,
    },
  }],
  scheduledAt: Date,
}, {
  timestamps: true,
});

const Consultation = mongoose.model<IConsultation>('Consultation', consultationSchema);

export default Consultation;


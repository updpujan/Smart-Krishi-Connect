import mongoose, { Document, Schema } from 'mongoose';

export interface IJob extends Document {
  title: string;
  description: string;
  category: string;
  location?: {
    city?: string;
    district?: string;
  };
  salary?: {
    min?: number;
    max?: number;
    currency?: string;
  };
  requirements?: string[];
  postedBy: mongoose.Types.ObjectId;
  postedByType: 'farmer' | 'organization';
  applicants: mongoose.Types.ObjectId[];
  status: 'open' | 'closed' | 'filled';
  deadline?: Date;
}

const jobSchema = new Schema<IJob>({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    required: true,
  },
  category: {
    type: String,
    required: true,
  },
  location: {
    city: String,
    district: String,
  },
  salary: {
    min: Number,
    max: Number,
    currency: {
      type: String,
      default: 'NPR',
    },
  },
  requirements: {
    type: [String],
    default: [],
  },
  postedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  postedByType: {
    type: String,
    enum: ['farmer', 'organization'],
    required: true,
  },
  applicants: [{
    type: Schema.Types.ObjectId,
    ref: 'User',
  }],
  status: {
    type: String,
    enum: ['open', 'closed', 'filled'],
    default: 'open',
  },
  deadline: Date,
}, {
  timestamps: true,
});

const Job = mongoose.model<IJob>('Job', jobSchema);

export default Job;


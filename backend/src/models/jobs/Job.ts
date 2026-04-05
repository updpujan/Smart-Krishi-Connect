import mongoose, { Schema, Document } from 'mongoose';

export interface ICustomField {
  label: string;
  type: 'text' | 'textarea' | 'file' | 'dropdown' | 'number' | 'date';
  options?: string[];
  required: boolean;
}

export interface IJob extends Document {
  title: string;
  description: string;
  category: string[];
  location?: {
    city?: string;
    district?: string;
  };
  salary?: {
    type: 'negotiable' | 'amount' | 'both';
    amount?: number;
    currency?: string;
  };
  requirements?: string[];
  customFields?: ICustomField[];
  postedBy: mongoose.Types.ObjectId;
  postedByType: 'farmer' | 'organization';
  applicants: mongoose.Types.ObjectId[];
  status: 'open' | 'closed' | 'filled' | 'deleted';
  isDisabled: boolean;
  disabledBy?: mongoose.Types.ObjectId;
  disabledAt?: Date;
  disabledReason?: string;
  deletedBy?: mongoose.Types.ObjectId;
  deletedAt?: Date;
  deletionReason?: string;
  deadline?: Date;
}

const customFieldSchema = new Schema({
  label: { type: String, required: true },
  type: {
    type: String,
    enum: ['text', 'textarea', 'file', 'dropdown', 'number', 'date'],
    required: true,
    default: 'text'
  },
  options: [{ type: String }],
  required: { type: Boolean, default: false }
}, { _id: false });

const jobSchema = new Schema<IJob>(
  {
    title: {
      type: String,
      required: [true, 'Job title is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Job description is required'],
    },
    category: [{
      type: String,
      trim: true,
    }],
    location: {
      city: { type: String },
      district: { type: String },
    },
    salary: {
      type: {
        type: String,
        enum: ['negotiable', 'amount', 'both'],
      },
      amount: { type: Number },
      currency: { type: String, default: 'NPR' },
    },
    requirements: [{ type: String }],
    customFields: [customFieldSchema],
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
    applicants: [
      {
        type: Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    status: {
      type: String,
      enum: ['open', 'closed', 'filled', 'deleted'],
      default: 'open',
    },
    isDisabled: {
      type: Boolean,
      default: false,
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
    deadline: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

const Job = mongoose.model<IJob>('Job', jobSchema);

export default Job;

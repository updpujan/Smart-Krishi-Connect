import mongoose, { Schema, Document } from 'mongoose';

export interface ICustomFieldAnswer {
  fieldLabel: string;
  fieldType: string;
  value: string;
  originalFileName?: string;
}

export interface IJobApplication extends Document {
  job: mongoose.Types.ObjectId;
  applicant: mongoose.Types.ObjectId;
  documents: string[];
  customFieldAnswers: ICustomFieldAnswer[];
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  appointmentDate?: Date;
  notes?: string;
}

const customFieldAnswerSchema = new Schema({
  fieldLabel: { type: String, required: true },
  fieldType: { type: String, required: true },
  value: { type: String, default: '' },
  originalFileName: { type: String },
}, { _id: false });

const jobApplicationSchema = new Schema<IJobApplication>(
  {
    job: {
      type: Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
    },
    applicant: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    documents: [{ type: String }],
    customFieldAnswers: [customFieldAnswerSchema],
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewedAt: {
      type: Date,
    },
    appointmentDate: {
      type: Date,
    },
    notes: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

// Ensure one application per job per user
jobApplicationSchema.index({ job: 1, applicant: 1 }, { unique: true });

const JobApplication = mongoose.model<IJobApplication>('JobApplication', jobApplicationSchema);

export default JobApplication;

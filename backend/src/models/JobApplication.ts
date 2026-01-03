import mongoose, { Document, Schema } from 'mongoose';

export interface IJobApplication extends Document {
  job: mongoose.Types.ObjectId;
  applicant: mongoose.Types.ObjectId;
  experience: string;
  additionalInfo?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  visitDate?: Date;
  appointmentDate?: Date;
  notes?: string;
  rejectionReason?: string;
}

const jobApplicationSchema = new Schema<IJobApplication>({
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
  experience: {
    type: String,
    required: true,
  },
  additionalInfo: {
    type: String,
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending',
  },
  reviewedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
  },
  reviewedAt: Date,
  visitDate: Date,
  appointmentDate: Date,
  notes: String,
  rejectionReason: String,
}, {
  timestamps: true,
});

// Prevent duplicate applications
jobApplicationSchema.index({ job: 1, applicant: 1 }, { unique: true });

const JobApplication = mongoose.model<IJobApplication>('JobApplication', jobApplicationSchema);

export default JobApplication;











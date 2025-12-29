import mongoose, { Document, Schema } from 'mongoose';

export interface IRoleApplication extends Document {
  user: mongoose.Types.ObjectId;
  role: 'farmer' | 'organization' | 'expert';
  status: 'pending' | 'approved' | 'rejected';
  documents: string[];
  additionalInfo?: {
    organizationName?: string;
    expertise?: string[];
    farmSize?: string;
    yearsOfExperience?: number;
    [key: string]: any;
  };
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  rejectionReason?: string;
}

const roleApplicationSchema = new Schema<IRoleApplication>({
  user: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  role: {
    type: String,
    enum: ['farmer', 'organization', 'expert'],
    required: true,
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending',
  },
  documents: {
    type: [String],
    default: [],
  },
  additionalInfo: {
    type: Schema.Types.Mixed,
    default: {},
  },
  reviewedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
  },
  reviewedAt: Date,
  rejectionReason: String,
}, {
  timestamps: true,
});

const RoleApplication = mongoose.model<IRoleApplication>('RoleApplication', roleApplicationSchema);

export default RoleApplication;


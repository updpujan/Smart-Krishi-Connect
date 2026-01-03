import mongoose, { Document, Schema } from 'mongoose';

// Document metadata interface
export interface IDocumentMeta {
  path: string;
  documentType: string;
  originalName: string;
}

export interface IRoleApplication extends Document {
  user: mongoose.Types.ObjectId;
  role: 'farmer' | 'organization' | 'expert';
  status: 'pending' | 'approved' | 'rejected';
  documents: IDocumentMeta[];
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

// Schema for document metadata
const documentMetaSchema = new Schema<IDocumentMeta>({
  path: {
    type: String,
    required: true,
  },
  documentType: {
    type: String,
    required: true,
    default: 'document',
  },
  originalName: {
    type: String,
    required: true,
  },
}, { _id: false });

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
    type: [documentMetaSchema],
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

import mongoose, { Document, Schema } from 'mongoose';

export interface IReport extends Document {
  reportId: string;
  reportedBy: mongoose.Types.ObjectId;
  reportType: 'user' | 'system' | 'content';
  issueType: string;
  description: string;
  screenshots: string[];
  referenceType?: 'job' | 'product' | 'comment' | 'chat' | 'post' | 'user' | 'other';
  referenceId?: string;
  reportedUser?: mongoose.Types.ObjectId;
  status: 'pending' | 'on_work' | 'solved' | 'rejected';
  adminNotes?: string;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
}

const reportSchema = new Schema<IReport>({
  reportId: {
    type: String,
    unique: true,
    sparse: true,
  },
  reportedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  reportType: {
    type: String,
    enum: ['user', 'system', 'content'],
    required: true,
  },
  issueType: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: true,
  },
  screenshots: {
    type: [String],
    default: [],
  },
  referenceType: {
    type: String,
    enum: ['job', 'product', 'comment', 'chat', 'post', 'user', 'other'],
  },
  referenceId: {
    type: String,
  },
  reportedUser: {
    type: Schema.Types.ObjectId,
    ref: 'User',
  },
  status: {
    type: String,
    enum: ['pending', 'on_work', 'solved', 'rejected'],
    default: 'pending',
  },
  adminNotes: {
    type: String,
  },
  reviewedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
  },
  reviewedAt: Date,
}, {
  timestamps: true,
});

// Generate unique report ID before saving
reportSchema.pre('save', async function(next) {
  if (!this.reportId) {
    // Generate unique report ID
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000);
    this.reportId = `RPT-${timestamp}-${random}`;
    
    // If no referenceId is provided, use the reportId as reference
    if (!this.referenceId) {
      this.referenceId = this.reportId;
    }
  }
  next();
});

const Report = mongoose.model<IReport>('Report', reportSchema);

export default Report;


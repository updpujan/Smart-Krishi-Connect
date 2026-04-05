import mongoose, { Document, Schema } from 'mongoose';

export interface IRefundRequest extends Document {
    booking: mongoose.Types.ObjectId;
    user: mongoose.Types.ObjectId;       // customer who paid
    expert: mongoose.Types.ObjectId;     // expert who missed
    package: mongoose.Types.ObjectId;
    amount: number;                       // same as amountPaid
    reason: string;
    type: 'meeting_cancelled' | 'meeting_missed';
    status: 'pending' | 'completed' | 'rejected';
    createdBy: mongoose.Types.ObjectId;  // admin who created
    completedBy?: mongoose.Types.ObjectId;
    completedAt?: Date;
    rejectionReason?: string;
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
}

const refundRequestSchema = new Schema<IRefundRequest>({
    booking: {
        type: Schema.Types.ObjectId,
        ref: 'Booking',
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
    package: {
        type: Schema.Types.ObjectId,
        ref: 'ExpertPackage',
        required: true,
    },
    amount: {
        type: Number,
        required: true,
        min: 0,
    },
    reason: {
        type: String,
        required: true,
    },
    type: {
        type: String,
        enum: ['meeting_cancelled', 'meeting_missed'],
        required: true,
    },
    status: {
        type: String,
        enum: ['pending', 'completed', 'rejected'],
        default: 'pending',
    },
    createdBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    completedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
    },
    completedAt: { type: Date },
    rejectionReason: { type: String },
    notes: { type: String },
}, {
    timestamps: true,
});

refundRequestSchema.index({ status: 1, createdAt: -1 });
refundRequestSchema.index({ user: 1 });
refundRequestSchema.index({ booking: 1 });

const RefundRequest = mongoose.model<IRefundRequest>('RefundRequest', refundRequestSchema);

export default RefundRequest;

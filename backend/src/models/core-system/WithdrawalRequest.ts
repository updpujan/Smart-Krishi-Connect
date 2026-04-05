import mongoose, { Document, Schema } from 'mongoose';

export interface IPaymentMethodSnapshot {
  type: 'bank' | 'esewa' | 'khalti' | 'other';
  label: string;
  holderName: string;
  accountNumber?: string;
  bankName?: string;
  branchName?: string;
  phoneNumber?: string;
  additionalInfo?: string;
}

export interface IWithdrawalRequest extends Document {
    consultant: mongoose.Types.ObjectId;
    amount: number;
    commission: number;
    status: 'pending' | 'completed' | 'rejected' | 'cancelled';
    type: 'expert' | 'vendor';
    paymentMethod?: IPaymentMethodSnapshot;
    requestedAt: Date;
    completedAt?: Date;
    completedBy?: mongoose.Types.ObjectId;
    rejectionReason?: string;
    createdAt: Date;
    updatedAt: Date;
}

const paymentMethodSnapshotSchema = new Schema<IPaymentMethodSnapshot>({
    type: { type: String, enum: ['bank', 'esewa', 'khalti', 'other'], required: true },
    label: { type: String, required: true },
    holderName: { type: String, required: true },
    accountNumber: String,
    bankName: String,
    branchName: String,
    phoneNumber: String,
    additionalInfo: String,
}, { _id: false });

const withdrawalRequestSchema = new Schema<IWithdrawalRequest>({
    consultant: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    amount: {
        type: Number,
        required: true,
        min: 500,
    },
    commission: {
        type: Number,
        default: 0,
    },
    status: {
        type: String,
        enum: ['pending', 'completed', 'rejected', 'cancelled'],
        default: 'pending',
    },
    type: {
        type: String,
        enum: ['expert', 'vendor'],
        default: 'expert',
    },
    paymentMethod: {
        type: paymentMethodSnapshotSchema,
        default: undefined,
    },
    requestedAt: {
        type: Date,
        default: Date.now,
    },
    completedAt: { type: Date },
    completedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
    },
    rejectionReason: { type: String },
}, {
    timestamps: true,
});

withdrawalRequestSchema.index({ consultant: 1, type: 1, createdAt: -1 });
withdrawalRequestSchema.index({ status: 1, type: 1, createdAt: -1 });

const WithdrawalRequest = mongoose.model<IWithdrawalRequest>('WithdrawalRequest', withdrawalRequestSchema);

export default WithdrawalRequest;

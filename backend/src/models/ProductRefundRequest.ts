import mongoose, { Document, Schema } from 'mongoose';

export interface IProductRefundRequest extends Document {
    order: mongoose.Types.ObjectId;
    product: mongoose.Types.ObjectId;
    buyer: mongoose.Types.ObjectId;
    seller: mongoose.Types.ObjectId;
    amount: number;
    reason: string;
    proofImage?: string;
    status: 'pending' | 'processing' | 'approved' | 'rejected';
    adminNote?: string;
    reviewedBy?: mongoose.Types.ObjectId;
    reviewedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const productRefundRequestSchema = new Schema<IProductRefundRequest>({
    order: {
        type: Schema.Types.ObjectId,
        ref: 'Order',
        required: true,
    },
    product: {
        type: Schema.Types.ObjectId,
        ref: 'Product',
        required: true,
    },
    buyer: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    seller: {
        type: Schema.Types.ObjectId,
        ref: 'User',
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
    proofImage: {
        type: String,
    },
    status: {
        type: String,
        enum: ['pending', 'processing', 'approved', 'rejected'],
        default: 'pending',
    },
    adminNote: {
        type: String,
    },
    reviewedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
    },
    reviewedAt: {
        type: Date,
    },
}, {
    timestamps: true,
});

productRefundRequestSchema.index({ order: 1, product: 1, buyer: 1 });
productRefundRequestSchema.index({ status: 1 });

const ProductRefundRequest = mongoose.model<IProductRefundRequest>('ProductRefundRequest', productRefundRequestSchema);

export default ProductRefundRequest;

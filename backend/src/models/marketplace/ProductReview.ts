import mongoose, { Document, Schema } from 'mongoose';

export interface IProductReview extends Document {
    product: mongoose.Types.ObjectId;
    user: mongoose.Types.ObjectId;
    rating: number;
    comment: string;
    createdAt: Date;
    updatedAt: Date;
}

const ProductReviewSchema = new Schema<IProductReview>({
    product: {
        type: Schema.Types.ObjectId,
        ref: 'Product',
        required: true,
    },
    user: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    rating: {
        type: Number,
        required: true,
        min: 1,
        max: 5,
    },
    comment: {
        type: String,
        required: true,
        trim: true,
    },
}, {
    timestamps: true,
});

// Prevent multiple reviews from the same user for the same product
ProductReviewSchema.index({ product: 1, user: 1 }, { unique: true });

const ProductReview = mongoose.model<IProductReview>('ProductReview', ProductReviewSchema);

export default ProductReview;

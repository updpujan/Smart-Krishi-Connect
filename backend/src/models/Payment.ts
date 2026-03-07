import mongoose, { Document, Schema } from 'mongoose';

// Interface for individual items in a payment (for product purchases)
export interface IPaymentItem {
    product: mongoose.Types.ObjectId;
    productName: string;
    vendor: mongoose.Types.ObjectId;
    vendorName: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    vendorUnitPrice?: number;
    vendorTotalPrice?: number;
}

// Interface for sellers involved in a payment
export interface IPaymentSeller {
    seller: mongoose.Types.ObjectId;
    sellerName: string;
    sellerEmail: string;
    amount: number; // Amount for this seller's items
}

// Main Payment interface
export interface IPayment extends Document {
    transactionId: string;          // Khalti transaction_id
    pidx: string;                   // Khalti payment identifier
    amount: number;                 // Total amount in paisa
    fee: number;                    // Khalti fee
    paymentType: 'product' | 'subscription' | 'consultation';
    status: 'Completed';            // Only store successful payments
    payerPhone: string;             // Khalti ID of payer

    // Buyer information
    buyer: mongoose.Types.ObjectId;
    buyerName: string;
    buyerEmail: string;
    buyerPhone: string;

    // Sellers involved
    sellers: IPaymentSeller[];

    // For product payments
    orderId?: string;               // Our generated order ID
    items?: IPaymentItem[];

    // For subscription payments
    subscriptionId?: mongoose.Types.ObjectId;
    bookingId?: mongoose.Types.ObjectId;
    packageId?: mongoose.Types.ObjectId;
    expertId?: mongoose.Types.ObjectId;
    expertName?: string;
    serviceCharge?: number;

    // Full Khalti response for records
    khaltiResponse: object;

    createdAt: Date;
    updatedAt: Date;
}

const PaymentItemSchema = new Schema<IPaymentItem>({
    product: {
        type: Schema.Types.ObjectId,
        ref: 'Product',
        required: true,
    },
    productName: {
        type: String,
        required: true,
    },
    vendor: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    vendorName: {
        type: String,
        required: true,
    },
    quantity: {
        type: Number,
        required: true,
        min: 1,
    },
    unitPrice: {
        type: Number,
        required: true,
    },
    totalPrice: {
        type: Number,
        required: true,
    },
    vendorUnitPrice: {
        type: Number,
    },
    vendorTotalPrice: {
        type: Number,
    },
}, { _id: false });

const PaymentSellerSchema = new Schema<IPaymentSeller>({
    seller: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    sellerName: {
        type: String,
        required: true,
    },
    sellerEmail: {
        type: String,
        required: true,
    },
    amount: {
        type: Number,
        required: true,
    },
}, { _id: false });

const PaymentSchema = new Schema<IPayment>({
    transactionId: {
        type: String,
        required: true,
        unique: true,
    },
    pidx: {
        type: String,
        required: true,
        unique: true,
    },
    amount: {
        type: Number,
        required: true,
    },
    fee: {
        type: Number,
        default: 0,
    },
    paymentType: {
        type: String,
        enum: ['product', 'rental', 'subscription', 'consultation'], // 'rental' kept for DB backward compatibility
        required: true,
    },
    status: {
        type: String,
        enum: ['Completed'],
        default: 'Completed',
    },
    payerPhone: {
        type: String,
        default: '',
    },

    // Buyer info
    buyer: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    buyerName: {
        type: String,
        required: true,
    },
    buyerEmail: {
        type: String,
        required: true,
    },
    buyerPhone: {
        type: String,
        default: '',
    },

    // Sellers
    sellers: [PaymentSellerSchema],

    // Product specific
    orderId: {
        type: String,
    },
    items: [PaymentItemSchema],

    // Subscription/Consultation specific
    subscriptionId: {
        type: Schema.Types.ObjectId,
        ref: 'Subscription',
    },
    bookingId: {
        type: Schema.Types.ObjectId,
        ref: 'Booking',
    },
    packageId: {
        type: Schema.Types.ObjectId,
        ref: 'ExpertPackage',
    },
    expertId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
    },
    expertName: {
        type: String,
    },
    serviceCharge: {
        type: Number,
        default: 0,
    },

    // Full Khalti response
    khaltiResponse: {
        type: Schema.Types.Mixed,
        required: true,
    },
}, {
    timestamps: true,
});

// Indexes for efficient queries
PaymentSchema.index({ buyer: 1, createdAt: -1 });
PaymentSchema.index({ 'sellers.seller': 1, createdAt: -1 });
PaymentSchema.index({ paymentType: 1, createdAt: -1 });
PaymentSchema.index({ createdAt: -1 });

const Payment = mongoose.model<IPayment>('Payment', PaymentSchema);

export default Payment;

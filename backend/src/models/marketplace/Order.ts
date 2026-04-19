import mongoose, { Document, Schema } from 'mongoose';
import { generateBillNumber } from '../../utils/orderBilling.js';

export interface IOrderItem {
    product: mongoose.Types.ObjectId;
    quantity: number;
    price: number; // Price at time of purchase
}

export interface IShippingAddress {
    fullName: string;
    phone: string;
    addressLine1: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
}

export interface IOrder extends Document {
    orderId: string;
    billNumber: string;
    buyer: mongoose.Types.ObjectId;
    seller: mongoose.Types.ObjectId;
    items: IOrderItem[];
    totalAmount: number;
    deliveryCharge: number;
    shippingAddress: IShippingAddress;
    paymentMethod: string;
    paymentStatus: 'pending' | 'completed' | 'failed' | 'refunded';
    orderStatus: 'placed' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';
    trackingNumber?: string;
    deliveredAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const ShippingAddressSchema = new Schema<IShippingAddress>({
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    addressLine1: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    zipCode: { type: String, required: true },
    country: { type: String, required: true, default: 'Nepal' },
}, { _id: false });

const OrderItemSchema = new Schema<IOrderItem>({
    product: {
        type: Schema.Types.ObjectId,
        ref: 'Product',
        required: true,
    },
    quantity: {
        type: Number,
        required: true,
        min: 1,
    },
    price: {
        type: Number,
        required: true,
    },
}, { _id: false });

const OrderSchema = new Schema<IOrder>({
    orderId: {
        type: String,
        required: true,
        unique: true,
    },
    billNumber: {
        type: String,
        unique: true,
        sparse: true,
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
    items: [OrderItemSchema],
    totalAmount: {
        type: Number,
        required: true,
    },
    deliveryCharge: {
        type: Number,
        default: 0,
    },
    shippingAddress: {
        type: ShippingAddressSchema,
        required: true,
    },
    paymentMethod: {
        type: String,
        default: 'cash_on_delivery',
    },
    paymentStatus: {
        type: String,
        enum: ['pending', 'completed', 'failed', 'refunded'],
        default: 'pending',
    },
    orderStatus: {
        type: String,
        enum: ['placed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'],
        default: 'placed',
    },
    trackingNumber: {
        type: String,
    },
    deliveredAt: {
        type: Date,
    },
}, {
    timestamps: true,
});

OrderSchema.pre('validate', function (next) {
    if (!this.billNumber) {
        this.billNumber = generateBillNumber();
    }

    next();
});

const Order = mongoose.model<IOrder>('Order', OrderSchema);

export default Order;

import mongoose, { Document, Schema } from 'mongoose';

export interface IPendingProductOrder extends Document {
  orderId: string;
  userId: mongoose.Types.ObjectId;
  paymentType: string;
  shippingAddress: object;
  ordersBySeller: object;
  sellerInfo: object;
  subtotal: number;
  shippingFee: number;
  grandTotal: number;
  status: 'pending' | 'completed' | 'expired';
  createdAt: Date;
  updatedAt: Date;
}

const pendingProductOrderSchema = new Schema<IPendingProductOrder>({
  orderId: { type: String, required: true, unique: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  paymentType: { type: String, default: 'product' },
  shippingAddress: { type: Schema.Types.Mixed, required: true },
  ordersBySeller: { type: Schema.Types.Mixed, required: true },
  sellerInfo: { type: Schema.Types.Mixed, required: true },
  subtotal: { type: Number, required: true },
  shippingFee: { type: Number, required: true },
  grandTotal: { type: Number, required: true },
  status: { type: String, enum: ['pending', 'completed', 'expired'], default: 'pending' },
}, { timestamps: true });

// Auto-expire pending orders after 1 hour
pendingProductOrderSchema.index({ createdAt: 1 }, { expireAfterSeconds: 3600 });

const PendingProductOrder = mongoose.model<IPendingProductOrder>(
  'PendingProductOrder',
  pendingProductOrderSchema
);

export default PendingProductOrder;

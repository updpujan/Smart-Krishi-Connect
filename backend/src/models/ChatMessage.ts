import mongoose, { Document, Schema } from 'mongoose';

export interface IChatMessage extends Document {
  subscription?: mongoose.Types.ObjectId;
  booking?: mongoose.Types.ObjectId;
  conversation?: mongoose.Types.ObjectId;
  sender: mongoose.Types.ObjectId;
  receiver: mongoose.Types.ObjectId;
  message: string;
  messageType: 'text' | 'image' | 'video' | 'file' | 'emoji';
  imageUrl?: string;
  fileUrl?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
}

const chatMessageSchema = new Schema<IChatMessage>({
  subscription: {
    type: Schema.Types.ObjectId,
    ref: 'Subscription',
  },
  booking: {
    type: Schema.Types.ObjectId,
    ref: 'Booking',
  },
  conversation: {
    type: Schema.Types.ObjectId,
    ref: 'Conversation',
  },
  sender: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  receiver: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  message: {
    type: String,
    required: true,
  },
  messageType: {
    type: String,
    enum: ['text', 'image', 'video', 'file', 'emoji'],
    default: 'text',
  },
  imageUrl: {
    type: String,
  },
  fileUrl: {
    type: String,
  },
  fileName: {
    type: String,
  },
  fileType: {
    type: String,
  },
  fileSize: {
    type: Number,
  },
  isRead: {
    type: Boolean,
    default: false,
  },
  readAt: Date,
}, {
  timestamps: true,
});

// Index for efficient queries
chatMessageSchema.index({ subscription: 1, createdAt: -1 });
chatMessageSchema.index({ booking: 1, createdAt: -1 });
chatMessageSchema.index({ sender: 1, receiver: 1 });

const ChatMessage = mongoose.model<IChatMessage>('ChatMessage', chatMessageSchema);

export default ChatMessage;


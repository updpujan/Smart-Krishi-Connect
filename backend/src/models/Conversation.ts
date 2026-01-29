import mongoose, { Document, Schema } from 'mongoose';

export interface IConversation extends Document {
    participants: mongoose.Types.ObjectId[];
    lastMessage?: string;
    lastMessageSender?: mongoose.Types.ObjectId;
    lastMessageAt?: Date;
    metadata?: {
        orderId?: string;
        productId?: string;
    };
    createdAt: Date;
    updatedAt: Date;
}

const ConversationSchema = new Schema<IConversation>({
    participants: [{
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    }],
    lastMessage: String,
    lastMessageSender: {
        type: Schema.Types.ObjectId,
        ref: 'User',
    },
    lastMessageAt: Date,
    metadata: {
        orderId: String,
        productId: String,
    },
}, {
    timestamps: true,
});

// Index for finding user conversations
ConversationSchema.index({ participants: 1 });

const Conversation = mongoose.model<IConversation>('Conversation', ConversationSchema);

export default Conversation;

import mongoose, { Document, Schema } from 'mongoose';

export interface IBooking extends Document {
    user: mongoose.Types.ObjectId;
    expert: mongoose.Types.ObjectId;
    package: mongoose.Types.ObjectId;
    subscription: mongoose.Types.ObjectId;
    selectedDate: Date;
    selectedDay: number; // 0-6
    startTime: string;   // "10:00"
    endTime: string;     // "12:00"
    status: 'confirmed' | 'completed' | 'cancelled';
    zoomMeetingId?: string;
    zoomJoinUrl?: string;
    zoomStartUrl?: string;
    zoomPassword?: string;
    createdAt: Date;
    updatedAt: Date;
}

const bookingSchema = new Schema<IBooking>({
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
    subscription: {
        type: Schema.Types.ObjectId,
        ref: 'Subscription',
        required: true,
    },
    selectedDate: {
        type: Date,
        required: true,
    },
    selectedDay: {
        type: Number,
        required: true,
        min: 0,
        max: 6,
    },
    startTime: {
        type: String,
        required: true,
    },
    endTime: {
        type: String,
        required: true,
    },
    status: {
        type: String,
        enum: ['confirmed', 'completed', 'cancelled'],
        default: 'confirmed',
    },
    zoomMeetingId: String,
    zoomJoinUrl: String,
    zoomStartUrl: String,
    zoomPassword: String,
}, {
    timestamps: true,
});

bookingSchema.index({ user: 1, selectedDate: 1 });
bookingSchema.index({ expert: 1, selectedDate: 1 });
bookingSchema.index({ expert: 1, selectedDate: 1, startTime: 1 });

const Booking = mongoose.model<IBooking>('Booking', bookingSchema);

export default Booking;

import mongoose, { Document, Schema } from 'mongoose';

export interface IPostponeEntry {
    postponedBy: 'consultant' | 'user' | 'admin';
    oldDate: Date;
    oldStartTime: string;
    oldEndTime: string;
    newDate?: Date;
    newStartTime?: string;
    newEndTime?: string;
    reason: string;
    requestedAt: Date;
    status: 'applied' | 'pending' | 'rejected';
    rejectionReason?: string;
    respondedAt?: Date;
}

export interface IBooking extends Document {
    user: mongoose.Types.ObjectId;
    expert: mongoose.Types.ObjectId;
    package: mongoose.Types.ObjectId;
    subscription?: mongoose.Types.ObjectId; // backward compat, optional now
    selectedDate: Date;
    selectedDay: number; // 0-6
    startTime: string;   // "10:00"
    endTime: string;     // "12:00"
    status: 'confirmed' | 'completed' | 'cancelled' | 'missed';
    meetingStatus: 'upcoming' | 'ongoing' | 'completed' | 'missed';
    meetingStartedAt?: Date;
    meetingEndedAt?: Date;
    chatExpiresAt: Date; // meeting end date + 1 day
    amountPaid: number; // finalPrice paid by buyer
    consultantEarning: number; // price without service charge
    postponeHistory: IPostponeEntry[];
    postponeCount: number;
    zoomMeetingId?: string;
    zoomJoinUrl?: string;
    zoomStartUrl?: string;
    zoomPassword?: string;
    resolvedFromMissedMeeting: boolean;
    updatedAt: Date;
    hiddenFromUser: mongoose.Types.ObjectId[];
}

const postponeEntrySchema = new Schema<IPostponeEntry>({
    postponedBy: {
        type: String,
        enum: ['consultant', 'user', 'admin'],
        required: true,
    },
    oldDate: { type: Date, required: true },
    oldStartTime: { type: String, required: true },
    oldEndTime: { type: String, required: true },
    newDate: { type: Date },
    newStartTime: { type: String },
    newEndTime: { type: String },
    reason: { type: String, required: true },
    requestedAt: { type: Date, default: Date.now },
    status: {
        type: String,
        enum: ['applied', 'pending', 'rejected'],
        default: 'applied',
    },
    rejectionReason: { type: String },
    respondedAt: { type: Date },
}, { _id: true });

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
        enum: ['confirmed', 'completed', 'cancelled', 'missed'],
        default: 'confirmed',
    },
    meetingStatus: {
        type: String,
        enum: ['upcoming', 'ongoing', 'completed', 'missed'],
        default: 'upcoming',
    },
    meetingStartedAt: { type: Date },
    meetingEndedAt: { type: Date },
    chatExpiresAt: {
        type: Date,
        required: true,
    },
    amountPaid: {
        type: Number,
        default: 0,
    },
    consultantEarning: {
        type: Number,
        default: 0,
    },
    postponeHistory: [postponeEntrySchema],
    postponeCount: {
        type: Number,
        default: 0,
    },
    zoomMeetingId: String,
    zoomJoinUrl: String,
    zoomStartUrl: String,
    zoomPassword: String,
    resolvedFromMissedMeeting: {
        type: Boolean,
        default: false,
    },
    hiddenFromUser: [{
        type: Schema.Types.ObjectId,
        ref: 'User',
    }],
}, {
    timestamps: true,
});

bookingSchema.index({ user: 1, selectedDate: 1 });
bookingSchema.index({ expert: 1, selectedDate: 1 });
bookingSchema.index({ expert: 1, selectedDate: 1, startTime: 1 });
bookingSchema.index({ expert: 1, meetingStatus: 1 });

const Booking = mongoose.model<IBooking>('Booking', bookingSchema);

export default Booking;

import mongoose, { Schema, Document } from 'mongoose';

export interface IJobNotification extends Document {
    user: mongoose.Types.ObjectId;
    type: 'applied' | 'approved' | 'rejected';
    job: mongoose.Types.ObjectId;
    application?: mongoose.Types.ObjectId;
    message?: string;
    appointmentDate?: Date;
    isRead: boolean;
}

const jobNotificationSchema = new Schema<IJobNotification>(
    {
        user: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        type: {
            type: String,
            enum: ['applied', 'approved', 'rejected'],
            required: true,
        },
        job: {
            type: Schema.Types.ObjectId,
            ref: 'Job',
            required: true,
        },
        application: {
            type: Schema.Types.ObjectId,
            ref: 'JobApplication',
        },
        message: {
            type: String,
        },
        appointmentDate: {
            type: Date,
        },
        isRead: {
            type: Boolean,
            default: false,
        },
    },
    {
        timestamps: true,
    }
);

// Index for efficient queries
jobNotificationSchema.index({ user: 1, createdAt: -1 });
jobNotificationSchema.index({ user: 1, isRead: 1 });

const JobNotification = mongoose.model<IJobNotification>('JobNotification', jobNotificationSchema);

export default JobNotification;

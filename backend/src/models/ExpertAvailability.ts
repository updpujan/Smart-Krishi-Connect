import mongoose, { Document, Schema } from 'mongoose';

export interface ITimeRange {
    startTime: string; // "10:00"
    endTime: string;   // "12:00"
}

export interface IDaySlot {
    dayOfWeek: number; // 0=Sunday, 1=Monday ... 6=Saturday
    timeRanges: ITimeRange[];
}

export interface IExpertAvailability extends Document {
    expert: mongoose.Types.ObjectId;
    dateFrom: Date;
    dateTo: Date;
    slots: IDaySlot[];
    createdAt: Date;
    updatedAt: Date;
}

const timeRangeSchema = new Schema<ITimeRange>({
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
}, { _id: false });

const daySlotSchema = new Schema<IDaySlot>({
    dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
    timeRanges: [timeRangeSchema],
}, { _id: false });

const expertAvailabilitySchema = new Schema<IExpertAvailability>({
    expert: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    dateFrom: {
        type: Date,
        required: true,
    },
    dateTo: {
        type: Date,
        required: true,
    },
    slots: [daySlotSchema],
}, {
    timestamps: true,
});

expertAvailabilitySchema.index({ expert: 1 });
expertAvailabilitySchema.index({ expert: 1, dateFrom: 1, dateTo: 1 });

const ExpertAvailability = mongoose.model<IExpertAvailability>('ExpertAvailability', expertAvailabilitySchema);

export default ExpertAvailability;

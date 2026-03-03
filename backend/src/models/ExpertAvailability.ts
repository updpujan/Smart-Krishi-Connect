import mongoose, { Document, Schema } from 'mongoose';

export interface ITimeRange {
    startTime: string; // "10:00"
    endTime: string;   // "12:00"
}

export interface IDaySlot {
    dayOfWeek: number; // 0=Sunday, 1=Monday ... 6=Saturday
    timeRanges: ITimeRange[];
}

export interface IDateSlot {
    date: Date;
    timeRanges: ITimeRange[];
}

export interface IExpertAvailability extends Document {
    expert: mongoose.Types.ObjectId;
    mode: 'weekly' | 'specific_date';
    // Weekly mode fields
    slots: IDaySlot[];
    // Specific date mode fields
    dateSlots: IDateSlot[];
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

const dateSlotSchema = new Schema<IDateSlot>({
    date: { type: Date, required: true },
    timeRanges: [timeRangeSchema],
}, { _id: false });

const expertAvailabilitySchema = new Schema<IExpertAvailability>({
    expert: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    mode: {
        type: String,
        enum: ['weekly', 'specific_date'],
        default: 'weekly',
        required: true,
    },
    // Weekly recurring slots (used when mode='weekly')
    slots: [daySlotSchema],
    // Specific date slots (used when mode='specific_date')
    dateSlots: [dateSlotSchema],
}, {
    timestamps: true,
});

expertAvailabilitySchema.index({ expert: 1 });
expertAvailabilitySchema.index({ expert: 1, mode: 1 });

const ExpertAvailability = mongoose.model<IExpertAvailability>('ExpertAvailability', expertAvailabilitySchema);

export default ExpertAvailability;

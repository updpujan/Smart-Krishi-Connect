import mongoose, { Document, Schema } from 'mongoose';

export interface IWeatherRecord extends Document {
  farmer: mongoose.Types.ObjectId;
  field?: mongoose.Types.ObjectId;
  date: Date;
  temperature: number; // in Celsius
  humidity: number; // percentage
  rainfall: number; // in mm
  windSpeed?: number; // in km/h
  weatherCode?: number; // Open-Meteo WMO weather code
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const weatherRecordSchema = new Schema<IWeatherRecord>({
  farmer: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  field: {
    type: Schema.Types.ObjectId,
    ref: 'Field',
  },
  date: {
    type: Date,
    required: true,
  },
  temperature: {
    type: Number,
    required: true,
  },
  humidity: {
    type: Number,
    required: true,
    min: 0,
    max: 100,
  },
  rainfall: {
    type: Number,
    required: true,
    min: 0,
  },
  windSpeed: {
    type: Number,
    min: 0,
  },
  weatherCode: {
    type: Number,
    min: 0,
    max: 99,
  },
  notes: {
    type: String,
  },
}, {
  timestamps: true,
});

const WeatherRecord = mongoose.model<IWeatherRecord>('WeatherRecord', weatherRecordSchema);

export default WeatherRecord;


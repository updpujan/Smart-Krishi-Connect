import express, { Express } from 'express';
import { createServer } from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import connectDB from './config/database.js';
import { initializeSocket } from './socket/socketServer.js';

// Routes
import authRoutes from './routes/authRoutes.js';
import roleApplicationRoutes from './routes/roleApplicationRoutes.js';
import productRoutes from './routes/productRoutes.js';
import jobRoutes from './routes/jobRoutes.js';
import consultationRoutes from './routes/consultationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import forumRoutes from './routes/forumRoutes.js';
import packageRoutes from './routes/packageRoutes.js';
import subscriptionRoutes from './routes/subscriptionRoutes.js';
import ratingRoutes from './routes/ratingRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import expertRoutes from './routes/expertRoutes.js';
import farmRoutes from './routes/farmRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import cartRoutes from './routes/cartRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import vendorRoutes from './routes/vendorRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import availabilityRoutes from './routes/availabilityRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import withdrawalRoutes from './routes/withdrawalRoutes.js';

// Load env vars
dotenv.config();

// Connect to database
connectDB();

const app: Express = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from uploads directory
const uploadDir = process.env.UPLOAD_PATH || './uploads';
// Serve files from uploads directory - files can be accessed directly by filename
app.use(express.static(path.resolve(uploadDir)));
// Also serve with /uploads prefix for compatibility
app.use('/uploads', express.static(path.resolve(uploadDir)));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/role-applications', roleApplicationRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/vendor', vendorRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/consultations', consultationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/forum', forumRoutes);
app.use('/api/packages', packageRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/ratings', ratingRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/expert', expertRoutes);
app.use('/api/farm', farmRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/availability', availabilityRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/withdrawals', withdrawalRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Server is running' });
});

const PORT = process.env.PORT || 5000;

// Create HTTP server
const httpServer = createServer(app);

// Initialize Socket.io
initializeSocket(httpServer);

httpServer.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});


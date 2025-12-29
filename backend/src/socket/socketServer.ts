import { Server as HTTPServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import ChatMessage from '../models/ChatMessage.js';
import Subscription from '../models/Subscription.js';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  user?: any;
}

export const initializeSocket = (httpServer: HTTPServer) => {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // Authentication middleware for Socket.io
  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];
      
      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_super_secret_jwt_key') as { id: string };
      const user = await User.findById(decoded.id).select('-password');

      if (!user || !user.isActive) {
        return next(new Error('Authentication error: User not found or inactive'));
      }

      socket.userId = user._id.toString();
      socket.user = user;
      next();
    } catch (error) {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket: AuthenticatedSocket) => {
    console.log(`User connected: ${socket.userId}`);

    // Join subscription room
    socket.on('join_subscription', async (subscriptionId: string) => {
      try {
        const subscription = await Subscription.findById(subscriptionId);
        
        if (!subscription) {
          socket.emit('error', { message: 'Subscription not found' });
          return;
        }

        // Verify user is part of this subscription
        if (subscription.user.toString() !== socket.userId && 
            subscription.expert.toString() !== socket.userId) {
          socket.emit('error', { message: 'Not authorized' });
          return;
        }

        // Check if subscription is active
        const now = new Date();
        const isActive = subscription.isActive && subscription.endDate > now;

        socket.join(`subscription_${subscriptionId}`);
        socket.emit('subscription_joined', { subscriptionId, isActive });
      } catch (error) {
        socket.emit('error', { message: 'Failed to join subscription' });
      }
    });

    // Leave subscription room
    socket.on('leave_subscription', (subscriptionId: string) => {
      socket.leave(`subscription_${subscriptionId}`);
    });

    // Send message
    socket.on('send_message', async (data: {
      subscriptionId: string;
      message: string;
      messageType?: 'text' | 'image' | 'video' | 'file' | 'emoji';
      imageUrl?: string;
      fileUrl?: string;
      fileName?: string;
      fileType?: string;
      fileSize?: number;
    }) => {
      try {
        const { subscriptionId, message, messageType = 'text', imageUrl, fileUrl, fileName, fileType, fileSize } = data;

        const subscription = await Subscription.findById(subscriptionId);
        if (!subscription) {
          socket.emit('error', { message: 'Subscription not found' });
          return;
        }

        // Verify user is part of this subscription
        if (subscription.user.toString() !== socket.userId && 
            subscription.expert.toString() !== socket.userId) {
          socket.emit('error', { message: 'Not authorized' });
          return;
        }

        // Check if subscription is active
        const now = new Date();
        const isActive = subscription.isActive && subscription.endDate > now;

        if (!isActive) {
          socket.emit('error', { 
            message: 'Subscription has expired. Please renew to continue chatting.' 
          });
          return;
        }

        // Determine receiver
        const receiverId = subscription.user.toString() === socket.userId 
          ? subscription.expert 
          : subscription.user;

        // Save message to database
        const chatMessage = await ChatMessage.create({
          subscription: subscriptionId,
          sender: socket.userId,
          receiver: receiverId,
          message,
          messageType,
          imageUrl,
          fileUrl,
          fileName,
          fileType,
          fileSize,
          isRead: false,
        });

        // Populate sender and receiver
        const populatedMessage = await ChatMessage.findById(chatMessage._id)
          .populate('sender', 'name email avatar organizationName')
          .populate('receiver', 'name email avatar organizationName');

        // Emit to both users in the subscription room (but not to sender to avoid duplicates)
        socket.to(`subscription_${subscriptionId}`).emit('new_message', populatedMessage);
        
        // Also emit to sender separately (they already have it in state, but this ensures consistency)
        socket.emit('message_sent', populatedMessage);
      } catch (error) {
        console.error('Error sending message:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Typing indicator
    socket.on('typing', (data: { subscriptionId: string; isTyping: boolean }) => {
      socket.to(`subscription_${data.subscriptionId}`).emit('user_typing', {
        userId: socket.userId,
        isTyping: data.isTyping,
      });
    });

    // Disconnect
    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.userId}`);
    });
  });

  return io;
};


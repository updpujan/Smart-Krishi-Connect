import { Server as HTTPServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from '../models/core-system/User.js';
import ChatMessage from '../models/core-system/ChatMessage.js';
import Subscription from '../models/consultant/Subscription.js';
import Booking from '../models/consultant/Booking.js';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  user?: any;
}

export const initializeSocket = (httpServer: HTTPServer) => {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:3000',
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // Track online users: userId -> Set of socket IDs
  const onlineUsers = new Map<string, Set<string>>();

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

    // Track this user as online
    if (socket.userId) {
      if (!onlineUsers.has(socket.userId)) {
        onlineUsers.set(socket.userId, new Set());
      }
      onlineUsers.get(socket.userId)!.add(socket.id);
      // Broadcast online status to all connected clients
      io.emit('user_online_status', { userId: socket.userId, isOnline: true });
      // Send the full list of currently online users to the newly connected socket
      const onlineUserIds = Array.from(onlineUsers.keys());
      socket.emit('online_users_list', onlineUserIds);
    }

    // Handle check-online request
    socket.on('check_user_online', (userId: string) => {
      const isOnline = onlineUsers.has(userId) && onlineUsers.get(userId)!.size > 0;
      socket.emit('user_online_status', { userId, isOnline });
    });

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

    // Join booking room
    socket.on('join_booking', async (bookingId: string) => {
      try {
        const booking = await Booking.findById(bookingId);
        if (!booking) {
          socket.emit('error', { message: 'Booking not found' });
          return;
        }
        if (booking.user.toString() !== socket.userId && booking.expert.toString() !== socket.userId) {
          socket.emit('error', { message: 'Not authorized' });
          return;
        }
        const isActive = booking.chatExpiresAt ? new Date(booking.chatExpiresAt) > new Date() : true;
        socket.join(`booking_${bookingId}`);
        socket.emit('booking_joined', { bookingId, isActive });
      } catch (error) {
        socket.emit('error', { message: 'Failed to join booking chat' });
      }
    });

    // Leave booking room
    socket.on('leave_booking', (bookingId: string) => {
      socket.leave(`booking_${bookingId}`);
    });

    // Send message
    socket.on('send_message', async (data: {
      subscriptionId?: string;
      bookingId?: string;
      message: string;
      messageType?: 'text' | 'image' | 'video' | 'file' | 'emoji';
      imageUrl?: string;
      fileUrl?: string;
      fileName?: string;
      fileType?: string;
      fileSize?: number;
    }) => {
      try {
        const { subscriptionId, bookingId, message, messageType = 'text', imageUrl, fileUrl, fileName, fileType, fileSize } = data;

        // ---- BOOKING-BASED CHAT ----
        if (bookingId) {
          const booking = await Booking.findById(bookingId);
          if (!booking) {
            socket.emit('error', { message: 'Booking not found' });
            return;
          }
          if (booking.user.toString() !== socket.userId && booking.expert.toString() !== socket.userId) {
            socket.emit('error', { message: 'Not authorized' });
            return;
          }
          const isActive = booking.chatExpiresAt ? new Date(booking.chatExpiresAt) > new Date() : true;
          if (!isActive) {
            socket.emit('error', { message: 'Chat has expired for this booking.' });
            return;
          }
          const receiverId = booking.user.toString() === socket.userId
            ? booking.expert
            : booking.user;

          const chatMessage = await ChatMessage.create({
            booking: bookingId,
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

          const populatedMessage = await ChatMessage.findById(chatMessage._id)
            .populate('sender', 'name email avatar organizationName')
            .populate('receiver', 'name email avatar organizationName');

          socket.to(`booking_${bookingId}`).emit('new_message', populatedMessage);
          socket.emit('message_sent', populatedMessage);
          return;
        }

        // ---- SUBSCRIPTION-BASED CHAT ----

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
    socket.on('typing', (data: { subscriptionId?: string; bookingId?: string; isTyping: boolean }) => {
      if (data.bookingId) {
        socket.to(`booking_${data.bookingId}`).emit('user_typing', {
          userId: socket.userId,
          isTyping: data.isTyping,
        });
      } else if (data.subscriptionId) {
        socket.to(`subscription_${data.subscriptionId}`).emit('user_typing', {
          userId: socket.userId,
          isTyping: data.isTyping,
        });
      }
    });

    // ==========================================
    // CONVERSATION-BASED CHAT (Vendor/General)
    // ==========================================

    // Join conversation room
    socket.on('join_conversation', async (conversationId: string) => {
      try {
        const Conversation = (await import('../models/core-system/Conversation.js')).default;
        const conversation = await Conversation.findById(conversationId);

        if (!conversation) {
          socket.emit('error', { message: 'Conversation not found' });
          return;
        }

        // Verify user is part of this conversation
        const isParticipant = conversation.participants.some(
          (p: any) => p.toString() === socket.userId
        );

        if (!isParticipant) {
          socket.emit('error', { message: 'Not authorized to join this conversation' });
          return;
        }

        socket.join(`conversation_${conversationId}`);
        socket.emit('conversation_joined', { conversationId });
        console.log(`User ${socket.userId} joined conversation ${conversationId}`);
      } catch (error) {
        console.error('Error joining conversation:', error);
        socket.emit('error', { message: 'Failed to join conversation' });
      }
    });

    // Leave conversation room
    socket.on('leave_conversation', (conversationId: string) => {
      socket.leave(`conversation_${conversationId}`);
      console.log(`User ${socket.userId} left conversation ${conversationId}`);
    });

    // Send message in conversation
    socket.on('send_conversation_message', async (data: {
      conversationId: string;
      message: string;
    }) => {
      try {
        const { conversationId, message } = data;
        const Conversation = (await import('../models/core-system/Conversation.js')).default;
        const conversation = await Conversation.findById(conversationId);

        if (!conversation) {
          socket.emit('error', { message: 'Conversation not found' });
          return;
        }

        // Verify user is part of this conversation
        const isParticipant = conversation.participants.some(
          (p: any) => p.toString() === socket.userId
        );

        if (!isParticipant) {
          socket.emit('error', { message: 'Not authorized' });
          return;
        }

        // Determine receiver (the other participant who is not the sender)
        const receiverId = conversation.participants.find(
          (p: any) => p.toString() !== socket.userId
        );

        if (!receiverId) {
          socket.emit('error', { message: 'Recipient not found in conversation' });
          return;
        }

        // Save message to database
        const chatMessage = await ChatMessage.create({
          conversation: conversationId,
          sender: socket.userId,
          receiver: receiverId,
          message,
          messageType: 'text',
          isRead: false,
        });

        // Update conversation's last message
        await Conversation.findByIdAndUpdate(conversationId, {
          lastMessage: message,
          lastMessageSender: socket.userId,
          updatedAt: new Date(),
        });

        // Populate sender
        const populatedMessage = await ChatMessage.findById(chatMessage._id)
          .populate('sender', 'name email avatar organizationName');

        // Emit to all users in the conversation room (excluding sender to avoid duplicates)
        socket.to(`conversation_${conversationId}`).emit('new_conversation_message', populatedMessage);

        // Also emit to sender separately as confirmation (ensures sender sees their message)
        socket.emit('conversation_message_sent', populatedMessage);
      } catch (error) {
        console.error('Error sending conversation message:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });


    // Typing indicator for conversations
    socket.on('conversation_typing', (data: { conversationId: string; isTyping: boolean }) => {
      socket.to(`conversation_${data.conversationId}`).emit('conversation_user_typing', {
        userId: socket.userId,
        isTyping: data.isTyping,
      });
    });

    // Disconnect
    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.userId}`);
      // Remove this socket from online tracking
      if (socket.userId && onlineUsers.has(socket.userId)) {
        onlineUsers.get(socket.userId)!.delete(socket.id);
        if (onlineUsers.get(socket.userId)!.size === 0) {
          onlineUsers.delete(socket.userId);
          // Broadcast offline status
          io.emit('user_online_status', { userId: socket.userId, isOnline: false });
        }
      }
    });
  });

  return io;
};

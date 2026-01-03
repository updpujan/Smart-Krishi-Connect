import React, { useState, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { ChatMessage, Subscription } from '../../types';
import ReportButton from '../Report/ReportButton';

interface ChatProps {
  subscription: Subscription;
  isActive: boolean;
}

const Chat: React.FC<ChatProps> = ({ subscription, isActive }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();

  useEffect(() => {
    fetchMessages();
    const newSocket = initializeSocket();

    return () => {
      if (newSocket) {
        newSocket.emit('leave_subscription', subscription._id);
        newSocket.disconnect();
      }
    };
  }, [subscription._id]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const fetchMessages = async () => {
    try {
      const response = await api.get(`/chat/${subscription._id}`);
      if (response.data.success) {
        setMessages(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
    }
  };

  const initializeSocket = (): Socket | null => {
    const token = localStorage.getItem('token');
    if (!token) return null;

    const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
    const newSocket = io(API_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    newSocket.on('connect', () => {
      console.log('Socket connected');
      newSocket.emit('join_subscription', subscription._id);
    });

    newSocket.on('subscription_joined', (data: { subscriptionId: string; isActive: boolean }) => {
      console.log('Joined subscription:', data);
    });

    newSocket.on('new_message', (message: ChatMessage) => {
      setMessages((prev) => {
        // Check if message already exists to prevent duplicates
        if (prev.some(m => m._id === message._id)) {
          return prev;
        }
        return [...prev, message];
      });
      // Mark as read if message is for current user
      if (typeof message.receiver === 'object' && message.receiver._id === user?._id) {
        markAsRead();
      }
    });

    newSocket.on('message_sent', (message: ChatMessage) => {
      setMessages((prev) => {
        // Check if message already exists to prevent duplicates
        if (prev.some(m => m._id === message._id)) {
          return prev;
        }
        return [...prev, message];
      });
    });

    newSocket.on('user_typing', (data: { userId: string; isTyping: boolean }) => {
      if (data.userId !== user?._id) {
        setTypingUser(data.isTyping ? data.userId : null);
      }
    });

    newSocket.on('error', (error: { message: string }) => {
      console.error('Socket error:', error);
      alert(error.message);
    });

    setSocket(newSocket);
    return newSocket;
  };

  const markAsRead = async () => {
    try {
      await api.put(`/chat/${subscription._id}/read`);
    } catch (error) {
      console.error('Error marking messages as read:', error);
    }
  };

  const sendMessage = async (fileData?: { fileUrl: string; fileName: string; fileType: string; fileSize: number; messageType: string }) => {
    if ((!newMessage.trim() && !fileData) || !socket || !isActive) return;

    socket.emit('send_message', {
      subscriptionId: subscription._id,
      message: fileData ? fileData.fileName : newMessage.trim(),
      messageType: fileData ? fileData.messageType : 'text',
      fileUrl: fileData?.fileUrl,
      fileName: fileData?.fileName,
      fileType: fileData?.fileType,
      fileSize: fileData?.fileSize,
      imageUrl: fileData?.messageType === 'image' ? fileData.fileUrl : undefined,
    });

    setNewMessage('');
    setIsTyping(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await api.post('/chat/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data.success) {
        await sendMessage(response.data.data);
      }
    } catch (error: any) {
      console.error('Error uploading file:', error);
      alert(error.response?.data?.message || 'Failed to upload file');
    }
  };

  const handleTyping = (value: string) => {
    setNewMessage(value);
    if (!isTyping && socket) {
      setIsTyping(true);
      socket.emit('typing', { subscriptionId: subscription._id, isTyping: true });
      setTimeout(() => {
        setIsTyping(false);
        if (socket) {
          socket.emit('typing', { subscriptionId: subscription._id, isTyping: false });
        }
      }, 3000);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getSenderName = (sender: any) => {
    if (typeof sender === 'object' && sender) {
      return sender.organizationName || sender.name || 'Unknown';
    }
    return 'Unknown';
  };

  const isMyMessage = (message: ChatMessage) => {
    if (typeof message.sender === 'object') {
      return message.sender._id === user?._id;
    }
    return message.sender === user?._id;
  };

  return (
    <div className="flex flex-col h-[600px] border border-gray-300 rounded-lg bg-white">
      {/* Chat Header */}
      <div className="bg-[#2d5016] text-white p-4 rounded-t-lg">
        <h3 className="font-semibold">
          Chat with {typeof subscription.expert === 'object' ? subscription.expert.name : 'Expert'}
        </h3>
        {!isActive && (
          <p className="text-sm text-yellow-300 mt-1">
            Subscription expired. Renew to continue chatting.
          </p>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => (
          <div
            key={message._id}
            className={`flex items-start gap-2 ${isMyMessage(message) ? 'justify-end' : 'justify-start'}`}
          >
            {!isMyMessage(message) && (
              <ReportButton
                referenceType="chat"
                referenceId={message._id}
                reportedUser={typeof message.sender === 'object' ? message.sender._id : message.sender}
                variant="icon"
                className="mt-1"
              />
            )}
            <div
              className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                isMyMessage(message)
                  ? 'bg-[#2d5016] text-white'
                  : 'bg-gray-200 text-gray-800'
              }`}
            >
              {!isMyMessage(message) && (
                <p className="text-xs font-semibold mb-1">
                  {getSenderName(message.sender)}
                </p>
              )}
              {message.messageType === 'image' && (message.imageUrl || message.fileUrl) ? (
                <img src={message.imageUrl || message.fileUrl} alt="Shared" className="max-w-full rounded max-h-64" />
              ) : message.messageType === 'video' && message.fileUrl ? (
                <video src={message.fileUrl} controls className="max-w-full rounded max-h-64" />
              ) : message.messageType === 'file' && message.fileUrl ? (
                <div className="flex items-center gap-2 p-2 bg-white bg-opacity-20 rounded">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <div className="flex-1">
                    <a href={message.fileUrl} download={message.fileName} className="text-sm underline hover:no-underline">
                      {message.fileName || message.message}
                    </a>
                    {message.fileSize && (
                      <p className="text-xs opacity-75">
                        {(message.fileSize / 1024 / 1024).toFixed(2)} MB
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <p className="whitespace-pre-wrap">{message.message}</p>
              )}
              <p className="text-xs mt-1 opacity-75">
                {formatTime(message.createdAt)}
              </p>
            </div>
            {isMyMessage(message) && (
              <ReportButton
                referenceType="chat"
                referenceId={message._id}
                reportedUser={typeof message.receiver === 'object' ? message.receiver._id : message.receiver}
                variant="icon"
                className="mt-1"
              />
            )}
          </div>
        ))}
        {typingUser && (
          <div className="flex justify-start">
            <div className="bg-gray-200 px-4 py-2 rounded-lg">
              <div className="flex gap-1">
                <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-gray-300 p-4">
        {!isActive ? (
          <div className="text-center text-gray-500 py-4">
            Subscription expired. Please renew to continue chatting.
          </div>
        ) : (
          <div className="flex gap-2">
            <label className="cursor-pointer bg-gray-200 hover:bg-gray-300 px-4 py-2 rounded flex items-center">
              <input
                type="file"
                onChange={handleFileUpload}
                className="hidden"
                accept="image/*,video/*,.pdf,.doc,.docx,.txt,.zip,.rar"
              />
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
              </svg>
            </label>
            <input
              type="text"
              value={newMessage}
              onChange={(e) => handleTyping(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Type a message..."
              className="flex-1 px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#2d5016]"
            />
            <button
              onClick={() => sendMessage()}
              disabled={!newMessage.trim()}
              className="bg-[#2d5016] text-white px-6 py-2 rounded hover:bg-[#4a7c2a] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Send
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Chat;


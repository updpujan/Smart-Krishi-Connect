import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import Message from '../../components/Message';

interface User {
    _id: string;
    name: string;
    avatar?: string;
    organizationName?: string;
    role: string;
}

interface Conversation {
    _id: string;
    participants: User[];
    lastMessage?: string;
    lastMessageSender?: string;
    updatedAt: string;
}

interface ChatMsg {
    _id: string;
    sender: User;
    message: string;
    createdAt: string;
}

const VendorMessages: React.FC = () => {
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
    const [messages, setMessages] = useState<ChatMsg[]>([]);
    const [newMessage, setNewMessage] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [otherUserTyping, setOtherUserTyping] = useState(false);
    const [openMenuId, setOpenMenuId] = useState<string | null>(null);
    const [openConvMenuId, setOpenConvMenuId] = useState<string | null>(null);
    const { user } = useAuth();
    const { socket, isConnected, onlineUsers } = useSocket();
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const location = useLocation();

    // Auto-select conversation if passed from navigation (e.g., from product page)
    useEffect(() => {
        const state = location.state as { conversationId?: string; conversation?: Conversation } | null;
        if (state?.conversation) {
            setActiveConversation(state.conversation);
            // Add to conversations list if not already present
            setConversations(prev => {
                const exists = prev.some(c => c._id === state.conversation!._id);
                if (!exists) {
                    return [state.conversation!, ...prev];
                }
                return prev;
            });
            // Clear the navigation state to avoid re-selecting on refresh
            window.history.replaceState({}, document.title);
        }
    }, [location.state]);

    useEffect(() => {
        fetchConversations();
    }, []);

    // Socket.IO event handlers
    useEffect(() => {
        if (!socket || !activeConversation) return;

        // Join conversation room
        socket.emit('join_conversation', activeConversation._id);

        // Listen for new messages (from other users)
        const handleNewMessage = (msg: ChatMsg) => {
            setMessages(prev => {
                // Avoid duplicates
                if (prev.some(m => m._id === msg._id)) return prev;
                return [...prev, msg];
            });

            // Update conversation list
            setConversations(prev => prev.map(conv =>
                conv._id === activeConversation._id
                    ? { ...conv, lastMessage: msg.message, updatedAt: new Date().toISOString() }
                    : conv
            ).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()));
        };

        // Listen for sent message confirmation (for sender to see their own message)
        const handleMessageSent = (msg: ChatMsg) => {
            setMessages(prev => {
                // Avoid duplicates
                if (prev.some(m => m._id === msg._id)) return prev;
                return [...prev, msg];
            });

            // Update conversation list
            setConversations(prev => prev.map(conv =>
                conv._id === activeConversation._id
                    ? { ...conv, lastMessage: msg.message, updatedAt: new Date().toISOString() }
                    : conv
            ).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()));
        };

        // Listen for typing indicator
        const handleTyping = (data: { userId: string; isTyping: boolean }) => {
            if (data.userId !== user?._id) {
                setOtherUserTyping(data.isTyping);
            }
        };

        socket.on('new_conversation_message', handleNewMessage);
        socket.on('conversation_message_sent', handleMessageSent);
        socket.on('conversation_user_typing', handleTyping);

        // Cleanup: leave room on conversation change
        return () => {
            socket.emit('leave_conversation', activeConversation._id);
            socket.off('new_conversation_message', handleNewMessage);
            socket.off('conversation_message_sent', handleMessageSent);
            socket.off('conversation_user_typing', handleTyping);
            setOtherUserTyping(false);
        };
    }, [socket, activeConversation, user?._id]);


    useEffect(() => {
        if (activeConversation) {
            fetchMessages(activeConversation._id);
        }
    }, [activeConversation]);

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    const fetchConversations = async () => {
        try {
            const response = await api.get('/chat/conversations');
            if (response.data.success) {
                setConversations(response.data.data);
            }
        } catch (err) {
            console.error('Failed to fetch conversations', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchMessages = async (conversationId: string) => {
        try {
            const response = await api.get(`/chat/conversations/${conversationId}/messages`);
            if (response.data.success) {
                setMessages(response.data.data);
            }
        } catch (err) {
            console.error('Failed to fetch messages', err);
        }
    };

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newMessage.trim() || !activeConversation) return;

        // Use Socket.IO if connected, otherwise fall back to REST API
        if (socket && isConnected) {
            socket.emit('send_conversation_message', {
                conversationId: activeConversation._id,
                message: newMessage,
            });
            setNewMessage('');

            // Stop typing indicator
            if (typingTimeoutRef.current) {
                clearTimeout(typingTimeoutRef.current);
            }
            socket.emit('conversation_typing', { conversationId: activeConversation._id, isTyping: false });
        } else {
            // Fallback to REST API
            try {
                const response = await api.post(`/chat/conversations/${activeConversation._id}/messages`, {
                    message: newMessage
                });

                if (response.data.success) {
                    setMessages([...messages, response.data.data]);
                    setNewMessage('');

                    setConversations(prev => prev.map(conv =>
                        conv._id === activeConversation._id
                            ? { ...conv, lastMessage: newMessage, updatedAt: new Date().toISOString() }
                            : conv
                    ).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()));
                }
            } catch (err) {
                console.error('Failed to send message', err);
                setError('Failed to send message');
            }
        }
    };

    const handleTyping = useCallback(() => {
        if (!socket || !activeConversation) return;

        if (!isTyping) {
            setIsTyping(true);
            socket.emit('conversation_typing', { conversationId: activeConversation._id, isTyping: true });
        }

        // Clear existing timeout
        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
        }

        // Set new timeout to stop typing indicator
        typingTimeoutRef.current = setTimeout(() => {
            setIsTyping(false);
            socket.emit('conversation_typing', { conversationId: activeConversation._id, isTyping: false });
        }, 2000);
    }, [socket, activeConversation, isTyping]);

    const handleDeleteMessage = async (messageId: string) => {
        if (!activeConversation) return;
        try {
            const response = await api.delete(`/chat/conversations/${activeConversation._id}/messages/${messageId}`);
            if (response.data.success) {
                setMessages(prev => prev.filter(m => m._id !== messageId));
                setOpenMenuId(null);
                // Update conversation list
                fetchConversations();
            }
        } catch (err) {
            console.error('Failed to delete message', err);
            setError('Failed to delete message');
        }
    };

    const handleDeleteConversation = async (conversationId: string) => {
        try {
            const response = await api.delete(`/chat/conversations/${conversationId}`);
            if (response.data.success) {
                setConversations(prev => prev.filter(c => c._id !== conversationId));
                setOpenConvMenuId(null);
                // If we deleted the active conversation, clear the chat area
                if (activeConversation?._id === conversationId) {
                    setActiveConversation(null);
                    setMessages([]);
                }
            }
        } catch (err) {
            console.error('Failed to delete conversation', err);
            setError('Failed to delete conversation');
        }
    };

    const getOtherParticipant = (conversation: Conversation) => {
        return conversation.participants.find(p => p._id !== user?._id) || conversation.participants[0];
    };

    if (loading) return <div className="page-shell text-center text-gray-500">Loading messages...</div>;

    return (
        <div className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            {error && <div className="absolute top-0 left-0 w-full z-50"><Message type="error" message={error} onClose={() => setError('')} /></div>}
            <div className="flex min-h-[70vh] flex-col lg:flex-row">
            {/* Sidebar - Conversations List */}
            <div className={`${activeConversation ? 'hidden lg:flex' : 'flex'} w-full flex-col border-b border-gray-200 bg-white lg:w-[20rem] lg:min-w-[20rem] lg:border-b-0 lg:border-r`}>
                <div className="p-4 border-b border-gray-200">
                    <h2 className="text-xl font-bold text-gray-800">Messages</h2>
                    {isConnected && (
                        <span className="text-xs text-green-500 flex items-center gap-1 mt-1">
                            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                            Live
                        </span>
                    )}
                </div>
                <div className="overflow-y-auto flex-1">
                    {conversations.length === 0 ? (
                        <div className="p-4 text-center text-gray-500">No conversations yet.</div>
                    ) : (
                        conversations.map(conv => {
                            const otherUser = getOtherParticipant(conv);
                            return (
                                <div
                                    key={conv._id}
                                    onClick={() => { setActiveConversation(conv); setOpenConvMenuId(null); }}
                                    className={`p-4 border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors relative group/conv ${activeConversation?._id === conv._id ? 'bg-blue-50 hover:bg-blue-50' : ''
                                        }`}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="relative">
                                            <img
                                                src={otherUser?.avatar ? `http://localhost:5000/${otherUser.avatar}` : 'https://via.placeholder.com/40'}
                                                alt={otherUser?.name}
                                                className="w-10 h-10 rounded-full object-cover bg-gray-200"
                                            />
                                            {onlineUsers.includes(otherUser?._id || '') && (
                                                <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"></span>
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex justify-between items-baseline mb-1">
                                                <h3 className="text-sm font-semibold text-gray-900 truncate">{otherUser?.name || 'Unknown User'}</h3>
                                                <div className="flex items-center gap-1">
                                                    <span className="text-xs text-gray-400 whitespace-nowrap">
                                                        {new Date(conv.updatedAt).toLocaleDateString()}
                                                    </span>
                                                    {/* 3-dot menu for conversation */}
                                                    <div className="relative">
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setOpenConvMenuId(openConvMenuId === conv._id ? null : conv._id);
                                                            }}
                                                            className="rounded-full bg-transparent p-1 text-gray-400 transition-opacity hover:bg-gray-200 hover:text-gray-600 lg:opacity-0 lg:group-hover/conv:opacity-100"
                                                        >
                                                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                                                <circle cx="10" cy="4" r="1.5" />
                                                                <circle cx="10" cy="10" r="1.5" />
                                                                <circle cx="10" cy="16" r="1.5" />
                                                            </svg>
                                                        </button>
                                                        {openConvMenuId === conv._id && (
                                                            <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-30 min-w-[140px]">
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleDeleteConversation(conv._id);
                                                                    }}
                                                                    className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg flex items-center gap-2 bg-transparent border-none cursor-pointer"
                                                                >
                                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                                    </svg>
                                                                    Delete Chat
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                            <p className={`text-sm truncate ${conv.lastMessageSender !== user?._id && 'font-medium text-gray-700'}`}>
                                                {conv.lastMessageSender === user?._id ? 'You: ' : ''}{conv.lastMessage || 'Start a conversation'}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            {/* Main Chat Area */}
            <div className={`${activeConversation ? 'flex' : 'hidden lg:flex'} min-w-0 flex-1 flex-col bg-gray-50`}>
                {activeConversation ? (
                    <>
                        {/* Header */}
                        <div className="flex items-center gap-3 border-b border-gray-200 bg-white p-4 shadow-sm z-10">
                            <button
                                type="button"
                                onClick={() => setActiveConversation(null)}
                                className="rounded-lg border border-gray-200 p-2 text-gray-600 transition-colors hover:bg-gray-50 lg:hidden"
                                aria-label="Back to conversations"
                            >
                                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                </svg>
                            </button>
                            <img
                                src={getOtherParticipant(activeConversation)?.avatar
                                    ? `http://localhost:5000/${getOtherParticipant(activeConversation)?.avatar}`
                                    : 'https://via.placeholder.com/40'}
                                alt=""
                                className="w-10 h-10 rounded-full object-cover bg-gray-200"
                            />
                            <div>
                                <h3 className="font-bold text-gray-800">{getOtherParticipant(activeConversation)?.name}</h3>
                                <p className={`text-xs flex items-center gap-1 ${otherUserTyping ? 'text-green-600' : onlineUsers.includes(getOtherParticipant(activeConversation)?._id || '') ? 'text-green-600' : 'text-gray-400'}`}>
                                    {otherUserTyping ? (
                                        <>
                                            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                                            Typing...
                                        </>
                                    ) : onlineUsers.includes(getOtherParticipant(activeConversation)?._id || '') ? (
                                        <>
                                            <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                                            Online
                                        </>
                                    ) : (
                                        <>
                                            <span className="w-2 h-2 bg-gray-400 rounded-full"></span>
                                            Offline
                                        </>
                                    )}
                                </p>
                            </div>
                        </div>

                        {/* Messages */}
                        <div className="flex-1 overflow-y-auto p-3 space-y-4 sm:p-4" onClick={() => { setOpenMenuId(null); setOpenConvMenuId(null); }}>
                            {messages.map((msg) => {
                                const isMe = msg.sender._id === user?._id;
                                return (
                                    <div key={msg._id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                                        {!isMe && (
                                            <img
                                                src={msg.sender.avatar ? `http://localhost:5000/${msg.sender.avatar}` : 'https://via.placeholder.com/32'}
                                                className="w-8 h-8 rounded-full mr-2 self-end"
                                                alt=""
                                            />
                                        )}
                                        <div className="relative group">
                                            <div
                                                className={`max-w-[85%] px-4 py-2 rounded-2xl shadow-sm sm:max-w-[70%] ${isMe
                                                    ? 'bg-[#2d5016] text-white rounded-br-none'
                                                    : 'bg-white text-gray-800 border border-gray-100 rounded-bl-none'
                                                    }`}
                                            >
                                                <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                                                <span className={`text-[10px] block mt-1 text-right ${isMe ? 'text-green-200' : 'text-gray-400'}`}>
                                                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </div>
                                            {/* 3-dot menu for all messages */}
                                            <div className={`absolute ${isMe ? '-left-8' : '-right-8'} top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity`}>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setOpenMenuId(openMenuId === msg._id ? null : msg._id);
                                                    }}
                                                    className="p-1 rounded-full hover:bg-gray-200 text-gray-400 hover:text-gray-600"
                                                >
                                                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                                        <circle cx="10" cy="4" r="1.5" />
                                                        <circle cx="10" cy="10" r="1.5" />
                                                        <circle cx="10" cy="16" r="1.5" />
                                                    </svg>
                                                </button>
                                                {openMenuId === msg._id && (
                                                    <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-20 min-w-[120px]">
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleDeleteMessage(msg._id);
                                                            }}
                                                            className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg flex items-center gap-2"
                                                        >
                                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                            </svg>
                                                            Delete
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                            <div ref={messagesEndRef} />
                        </div>

                        {/* Input */}
                        <div className="p-4 bg-white border-t border-gray-200">
                            <form onSubmit={handleSendMessage} className="flex flex-col gap-2 sm:flex-row">
                                <input
                                    type="text"
                                    value={newMessage}
                                    onChange={(e) => {
                                        setNewMessage(e.target.value);
                                        handleTyping();
                                    }}
                                    placeholder="Type a message..."
                                    className="flex-1 px-4 py-2 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-[#2d5016] focus:border-transparent bg-gray-50"
                                />
                                <button
                                    type="submit"
                                    disabled={!newMessage.trim()}
                                    className="self-end rounded-full bg-[#2d5016] p-2 text-white transition-colors hover:bg-[#1e3a0f] disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
                                >
                                    <svg className="w-6 h-6 transform rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                                    </svg>
                                </button>
                            </form>
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
                        <svg className="w-20 h-20 mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        <h3 className="text-xl font-medium text-gray-500">Your Messages</h3>
                        <p className="mt-2 text-sm">Select a conversation from the sidebar to start chatting.</p>
                    </div>
                )}
            </div>
            </div>
        </div>
    );
};

export default VendorMessages;

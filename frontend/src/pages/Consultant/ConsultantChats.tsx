import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { Booking, ChatMessage } from '../../types';
import Chat from '../../components/Chat/Chat';
import { getEffectiveMeetingStatus } from '../../utils/meetingStatus';
import { showAlertToast } from '@/lib/feedback';

interface BookingWithChat {
    booking: Booking;
    unreadCount: number;
    lastMessage: ChatMessage | null;
}

const ConsultantChats: React.FC = () => {
    const [bookings, setBookings] = useState<BookingWithChat[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
    const [showMenu, setShowMenu] = useState<string | null>(null);

    useEffect(() => {
        fetchBookings();
    }, []);

    useEffect(() => {
        if (selectedBooking) {
            const interval = setInterval(() => fetchBookings(), 5000);
            return () => clearInterval(interval);
        }
    }, [selectedBooking]);

    const fetchBookings = async () => {
        try {
            const response = await api.get('/bookings/my');
            if (response.data.success) {
                const bookingsList: Booking[] = response.data.data;
                // For each booking, get unread count and last message
                const withChat = await Promise.all(
                    bookingsList.map(async (booking) => {
                        try {
                            const chatRes = await api.get(`/chat/booking/${booking._id}`);
                            const messages = chatRes.data.success ? chatRes.data.data : [];
                            const unreadCount = messages.filter((m: ChatMessage) =>
                                typeof m.sender === 'object'
                                    ? m.sender._id !== (typeof booking.user === 'object' ? booking.user._id : booking.user)
                                    : m.sender !== (typeof booking.user === 'object' ? booking.user._id : booking.user)
                            ).filter((m: ChatMessage) => !m.isRead).length;
                            return {
                                booking,
                                unreadCount,
                                lastMessage: messages.length > 0 ? messages[messages.length - 1] : null,
                            };
                        } catch {
                            return { booking, unreadCount: 0, lastMessage: null };
                        }
                    })
                );
                withChat.sort((a, b) => {
                    const timeA = a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : 0;
                    const timeB = b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : 0;
                    return timeB - timeA;
                });
                setBookings(withChat);
            }
        } catch (error) {
            console.error('Error fetching bookings:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleChatOpen = () => {
        if (!selectedBooking) return;
        setBookings(prev => prev.map(item => {
            if (item.booking._id === selectedBooking._id) {
                return { ...item, unreadCount: 0 };
            }
            return item;
        }));
    };

    const handleHideChat = async (e: React.MouseEvent, bookingId: string) => {
        e.stopPropagation();
        try {
            const response = await api.put(`/chat/booking/${bookingId}/hide`);
            if (response.data.success) {
                setBookings(prev => prev.filter(c => c.booking._id !== bookingId));
                if (selectedBooking?._id === bookingId) {
                    setSelectedBooking(null);
                }
                setShowMenu(null);
            }
        } catch (error) {
            console.error('Error hiding chat:', error);
            showAlertToast('Failed to delete chat. Please try again.');
        }
    };

    const isChatActive = (booking: Booking) => {
        if (!booking.chatExpiresAt) return !['completed', 'cancelled'].includes(getEffectiveMeetingStatus(booking));
        return new Date(booking.chatExpiresAt) > new Date();
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        const diff = Date.now() - date.getTime();
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);
        if (minutes < 1) return 'Just now';
        if (minutes < 60) return `${minutes}m ago`;
        if (hours < 24) return `${hours}h ago`;
        if (days < 7) return `${days}d ago`;
        return date.toLocaleDateString();
    };

    const getExpertName = (expert: any) => (typeof expert === 'object' && expert) ? (expert.name || 'Expert') : 'Expert';

    if (loading) return <div className="page-shell text-center py-16 text-gray-600">Loading...</div>;

    return (
        <div className="flex min-h-[70vh] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm lg:flex-row">
            <div className={`${selectedBooking ? 'hidden lg:flex' : 'flex'} w-full flex-col border-b border-gray-200 bg-white lg:w-80 lg:flex-shrink-0 lg:border-b-0 lg:border-r`}>
                <div className="p-4 border-b border-gray-200">
                    <h2 className="text-xl font-bold text-gray-800">My Chats</h2>
                    <p className="text-sm text-gray-500">{bookings.length} consultation(s)</p>
                </div>
                {bookings.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center p-4 text-gray-500 text-center">
                        No consultations yet. Purchase a package to start chatting.
                    </div>
                ) : (
                    <div className="flex-1 overflow-y-auto">
                        {bookings.map((item) => {
                            const booking = item.booking;
                            const expert = booking.expert;
                            const active = isChatActive(booking);
                            return (
                                <div key={booking._id} onClick={() => setSelectedBooking(booking)}
                                    className={`p-4 cursor-pointer border-b border-gray-100 ${selectedBooking?._id === booking._id ? 'bg-[#2d5016] text-white' : 'hover:bg-gray-50'}`}>
                                    <div className="flex items-start justify-between mb-2">
                                        <div className="flex items-center gap-3 flex-1">
                                            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold ${selectedBooking?._id === booking._id ? 'bg-white text-[#2d5016]' : 'bg-[#2d5016] text-white'}`}>
                                                {getExpertName(expert).charAt(0).toUpperCase()}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-semibold truncate">{getExpertName(expert)}</p>
                                                {typeof booking.package === 'object' && <p className="text-xs opacity-75 truncate">{booking.package.title}</p>}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 relative">
                                            {item.unreadCount > 0 && (
                                                <span className="bg-red-500 text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center">
                                                    {item.unreadCount}
                                                </span>
                                            )}

                                            {!active && (
                                                <div className="relative">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setShowMenu(showMenu === booking._id ? null : booking._id);
                                                        }}
                                                        className={`p-1 rounded-full hover:bg-gray-200 ${selectedBooking?._id === booking._id ? 'hover:bg-[#3d6026] text-white' : 'text-gray-500 hover:text-gray-800'}`}
                                                    >
                                                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                                                            <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
                                                        </svg>
                                                    </button>

                                                    {showMenu === booking._id && (
                                                        <>
                                                            <div
                                                                className="fixed inset-0 z-10"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setShowMenu(null);
                                                                }}
                                                            />
                                                            <div className="app-popover-panel absolute right-0 z-20 mt-1 w-36 overflow-hidden py-1">
                                                                <button
                                                                    onClick={(e) => handleHideChat(e, booking._id)}
                                                                    className="w-full px-4 py-2 text-left text-sm text-red-600 transition-colors hover:bg-red-50"
                                                                >
                                                                    Delete Chat
                                                                </button>
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    {item.lastMessage && (
                                        <p className={`text-sm truncate ${selectedBooking?._id === booking._id ? 'opacity-90' : 'text-gray-600'}`}>
                                            {item.lastMessage.message}
                                        </p>
                                    )}
                                    <div className="flex items-center justify-between mt-2">
                                        <span className={`text-xs ${selectedBooking?._id === booking._id ? 'opacity-75' : 'text-gray-500'}`}>
                                            {item.lastMessage ? formatDate(item.lastMessage.createdAt) : 'No messages'}
                                        </span>
                                        {!active && (
                                            <span className={`text-xs ${selectedBooking?._id === booking._id ? 'text-yellow-200' : 'text-yellow-600'}`}>
                                                Expired
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
            <div className={`${selectedBooking ? 'flex' : 'hidden lg:flex'} min-w-0 flex-1 flex-col bg-gray-50`}>
                {selectedBooking ? (
                    <>
                        <div className="flex items-center gap-3 border-b border-gray-200 bg-white px-4 py-3 lg:hidden">
                            <button
                                type="button"
                                onClick={() => setSelectedBooking(null)}
                                className="rounded-lg border border-gray-200 p-2 text-gray-600 transition-colors hover:bg-gray-50"
                                aria-label="Back to conversations"
                            >
                                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                </svg>
                            </button>
                            <div className="min-w-0">
                                <p className="truncate font-semibold text-gray-800">{getExpertName(selectedBooking.expert)}</p>
                                {typeof selectedBooking.package === 'object' && (
                                    <p className="truncate text-xs text-gray-500">{selectedBooking.package.title}</p>
                                )}
                            </div>
                        </div>
                        <div className="min-w-0 flex-1">
                            <Chat booking={selectedBooking} isActive={isChatActive(selectedBooking)} onChatOpen={handleChatOpen} />
                        </div>
                    </>
                ) : (
                    <div className="h-full flex flex-col items-center justify-center text-gray-400">
                        <svg className="w-16 h-16 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        <p className="text-gray-600">Select a consultation to view chat</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ConsultantChats;

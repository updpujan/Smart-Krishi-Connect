import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { Subscription, ChatMessage } from '../../types';
import Chat from '../../components/Chat/Chat';

interface SubscriberWithCount {
    subscription: Subscription;
    unreadCount: number;
    lastMessage: ChatMessage | null;
}

const ExpertMessages: React.FC = () => {
    const [subscribers, setSubscribers] = useState<SubscriberWithCount[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedSubscription, setSelectedSubscription] = useState<Subscription | null>(null);
    const { user } = useAuth();

    useEffect(() => {
        fetchSubscribers();
    }, []);

    useEffect(() => {
        if (selectedSubscription) {
            const interval = setInterval(() => fetchSubscribers(), 5000);
            return () => clearInterval(interval);
        }
    }, [selectedSubscription]);

    const fetchSubscribers = async () => {
        try {
            const response = await api.get('/expert/subscribers');
            if (response.data.success) setSubscribers(response.data.data);
        } catch (error) {
            console.error('Error fetching subscribers:', error);
        } finally {
            setLoading(false);
        }
    };

    const isSubscriptionActive = (subscription: Subscription) => {
        const endDate = new Date(subscription.endDate);
        return subscription.isActive && subscription.paymentStatus === 'completed' && endDate > new Date();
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

    const getUserName = (u: any) => (typeof u === 'object' && u) ? (u.organizationName || u.name || 'Unknown') : 'Unknown';

    if (loading) return <div className="text-center py-16 text-gray-600">Loading...</div>;

    return (
        <div className="flex h-full min-h-[calc(100vh-250px)]">
            <div className="w-80 bg-white border-r border-gray-200 flex flex-col">
                <div className="p-4 border-b border-gray-200">
                    <h2 className="text-xl font-bold text-gray-800">Messages</h2>
                    <p className="text-sm text-gray-500">{subscribers.length} subscribers</p>
                </div>
                {subscribers.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center p-4 text-gray-500 text-center">No subscribers yet</div>
                ) : (
                    <div className="flex-1 overflow-y-auto">
                        {subscribers.map((item) => {
                            const subscription = item.subscription;
                            const subscriber = typeof subscription.user === 'object' ? subscription.user : null;
                            const isActive = isSubscriptionActive(subscription);
                            return (
                                <div key={subscription._id} onClick={() => setSelectedSubscription(subscription)}
                                    className={`p-4 cursor-pointer border-b border-gray-100 ${selectedSubscription?._id === subscription._id ? 'bg-[#2d5016] text-white' : 'hover:bg-gray-50'}`}>
                                    <div className="flex items-start justify-between mb-2">
                                        <div className="flex items-center gap-3 flex-1">
                                            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold ${selectedSubscription?._id === subscription._id ? 'bg-white text-[#2d5016]' : 'bg-[#2d5016] text-white'}`}>
                                                {getUserName(subscriber).charAt(0).toUpperCase()}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-semibold truncate">{getUserName(subscriber)}</p>
                                                {typeof subscription.package === 'object' && <p className="text-xs opacity-75 truncate">{subscription.package.title}</p>}
                                            </div>
                                        </div>
                                        {item.unreadCount > 0 && <span className="bg-red-500 text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center">{item.unreadCount}</span>}
                                    </div>
                                    {item.lastMessage && <p className={`text-sm truncate ${selectedSubscription?._id === subscription._id ? 'opacity-90' : 'text-gray-600'}`}>{item.lastMessage.message}</p>}
                                    <div className="flex items-center justify-between mt-2">
                                        <span className={`text-xs ${selectedSubscription?._id === subscription._id ? 'opacity-75' : 'text-gray-500'}`}>
                                            {item.lastMessage ? formatDate(item.lastMessage.createdAt) : 'No messages'}
                                        </span>
                                        {!isActive && <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded">Expired</span>}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
            <div className="flex-1 bg-gray-50">
                {selectedSubscription ? (
                    <Chat subscription={selectedSubscription} isActive={isSubscriptionActive(selectedSubscription)} />
                ) : (
                    <div className="h-full flex flex-col items-center justify-center text-gray-400">
                        <svg className="w-16 h-16 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        <p className="text-gray-600">Select a subscriber to start chatting</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ExpertMessages;

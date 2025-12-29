import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { Subscription, ChatMessage } from '../../types';
import Chat from '../../components/Chat/Chat';

interface SubscriberWithCount {
  subscription: Subscription;
  unreadCount: number;
  lastMessage: ChatMessage | null;
}

const ExpertDashboard: React.FC = () => {
  const [subscribers, setSubscribers] = useState<SubscriberWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubscription, setSelectedSubscription] = useState<Subscription | null>(null);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user && user.roles.includes('expert')) {
      fetchSubscribers();
    } else {
      navigate('/consultant');
    }
  }, [user]);

  const fetchSubscribers = async () => {
    try {
      const response = await api.get('/expert/subscribers');
      if (response.data.success) {
        setSubscribers(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching subscribers:', error);
    } finally {
      setLoading(false);
    }
  };

  // Refresh subscribers when subscription changes or periodically
  useEffect(() => {
    if (selectedSubscription) {
      const interval = setInterval(() => {
        fetchSubscribers();
      }, 5000); // Refresh every 5 seconds

      return () => clearInterval(interval);
    }
  }, [selectedSubscription]);

  const isSubscriptionActive = (subscription: Subscription) => {
    const now = new Date();
    const endDate = new Date(subscription.endDate);
    return subscription.isActive && subscription.paymentStatus === 'completed' && endDate > now;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  const getUserName = (user: any) => {
    if (typeof user === 'object' && user) {
      return user.organizationName || user.name || 'Unknown';
    }
    return 'Unknown';
  };

  if (loading) {
    return <div className="text-center py-16 text-gray-600">Loading...</div>;
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-[#2d5016] text-3xl font-bold mb-2">My Subscribers</h1>
        <p className="text-gray-600">Manage your package subscribers and chat with them</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Subscribers List */}
        <div className="lg:col-span-1 bg-white rounded-lg shadow-md p-4">
          <h2 className="text-xl font-semibold mb-4">Subscribers ({subscribers.length})</h2>
          {subscribers.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No subscribers yet
            </div>
          ) : (
            <div className="space-y-2 max-h-[600px] overflow-y-auto">
              {subscribers.map((item) => {
                const subscription = item.subscription;
                const subscriber = typeof subscription.user === 'object' ? subscription.user : null;
                const isActive = isSubscriptionActive(subscription);

                return (
                  <div
                    key={subscription._id}
                    onClick={() => setSelectedSubscription(subscription)}
                    className={`p-3 rounded-lg cursor-pointer transition-colors ${
                      selectedSubscription?._id === subscription._id
                        ? 'bg-[#2d5016] text-white'
                        : 'bg-gray-50 hover:bg-gray-100'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2 flex-1">
                        {subscriber?.avatar ? (
                          <img
                            src={subscriber.avatar}
                            alt={getUserName(subscriber)}
                            className="w-10 h-10 rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-[#2d5016] text-white flex items-center justify-center font-semibold">
                            {getUserName(subscriber).charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold truncate">{getUserName(subscriber)}</p>
                          {typeof subscription.package === 'object' && (
                            <p className="text-xs opacity-75 truncate">
                              {subscription.package.title}
                            </p>
                          )}
                        </div>
                      </div>
                      {item.unreadCount > 0 && (
                        <span className="bg-red-500 text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center">
                          {item.unreadCount}
                        </span>
                      )}
                    </div>
                    {item.lastMessage && (
                      <p className={`text-sm truncate ${selectedSubscription?._id === subscription._id ? 'opacity-90' : 'text-gray-600'}`}>
                        {item.lastMessage.message}
                      </p>
                    )}
                    <div className="flex items-center justify-between mt-2">
                      <span className={`text-xs ${selectedSubscription?._id === subscription._id ? 'opacity-75' : 'text-gray-500'}`}>
                        {item.lastMessage ? formatDate(item.lastMessage.createdAt) : 'No messages'}
                      </span>
                      {!isActive && (
                        <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">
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

        {/* Chat Area */}
        <div className="lg:col-span-2">
          {selectedSubscription ? (
            <Chat
              subscription={selectedSubscription}
              isActive={isSubscriptionActive(selectedSubscription)}
            />
          ) : (
            <div className="bg-white rounded-lg shadow-md p-8 text-center">
              <svg className="w-16 h-16 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              <p className="text-gray-600">Select a subscriber to start chatting</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ExpertDashboard;


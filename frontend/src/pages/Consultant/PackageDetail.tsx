import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { ExpertPackage, Subscription, PackageRating } from '../../types';
import Chat from '../../components/Chat/Chat';
import ReportButton from '../../components/Report/ReportButton';

interface PackageDetailProps {
  isExpertView?: boolean;
}

const PackageDetail: React.FC<PackageDetailProps> = ({ isExpertView = false }) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const [packageData, setPackageData] = useState<ExpertPackage | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [ratings, setRatings] = useState<PackageRating[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'details' | 'chat' | 'reviews'>('details');
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [isRenewing, setIsRenewing] = useState(false);

  useEffect(() => {
    if (id) {
      fetchPackage();
      fetchRatings();
      if (isAuthenticated) {
        checkSubscription();
      }
    }
  }, [id, isAuthenticated]);

  const fetchPackage = async () => {
    try {
      const response = await api.get(`/packages/${id}`);
      if (response.data.success) {
        setPackageData(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching package:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkSubscription = async () => {
    try {
      const response = await api.get(`/subscriptions/check/${id}`);
      if (response.data.success && response.data.data.hasActiveSubscription) {
        setSubscription(response.data.data.subscription);
      }
    } catch (error) {
      console.error('Error checking subscription:', error);
    }
  };

  const fetchRatings = async () => {
    try {
      const response = await api.get(`/ratings/package/${id}`);
      if (response.data.success) {
        setRatings(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching ratings:', error);
    }
  };

  const handlePurchase = async () => {
    if (!isAuthenticated) {
      alert('Please login to purchase this package');
      navigate('/login');
      return;
    }

    if (!window.confirm(`Purchase this package for ${packageData?.currency} ${packageData?.price.toLocaleString()}? You will be redirected to Khalti for payment.`)) {
      return;
    }

    setIsSubscribing(true);
    try {
      const response = await api.post('/payments/initiate-subscription', { packageId: id });
      if (response.data.success && response.data.data.payment_url) {
        // Redirect to Khalti payment page
        window.location.href = response.data.data.payment_url;
      } else {
        alert('Failed to initiate payment');
      }
    } catch (error: any) {
      console.error('Error initiating payment:', error);
      alert(error.response?.data?.message || 'Failed to initiate payment');
      setIsSubscribing(false);
    }
  };

  const handleRenew = async () => {
    if (!subscription) return;

    if (!window.confirm(`Renew subscription for ${packageData?.currency} ${packageData?.price.toLocaleString()}? You will be redirected to Khalti for payment.`)) {
      return;
    }

    setIsRenewing(true);
    try {
      const response = await api.post('/payments/initiate-subscription', { packageId: id });
      if (response.data.success && response.data.data.payment_url) {
        // Redirect to Khalti payment page
        window.location.href = response.data.data.payment_url;
      } else {
        alert('Failed to initiate renewal payment');
        setIsRenewing(false);
      }
    } catch (error: any) {
      console.error('Error initiating renewal payment:', error);
      alert(error.response?.data?.message || 'Failed to initiate renewal payment');
      setIsRenewing(false);
    }
  };

  const handleSubmitRating = async () => {
    if (!isAuthenticated) {
      alert('Please login to rate this package');
      return;
    }

    if (rating === 0) {
      alert('Please select a rating');
      return;
    }

    try {
      const response = await api.post('/ratings', {
        packageId: id,
        rating,
        comment: comment.trim() || undefined,
      });

      if (response.data.success) {
        alert('Rating submitted successfully!');
        setRating(0);
        setComment('');
        fetchRatings();
        fetchPackage(); // Refresh to update average rating
      }
    } catch (error: any) {
      console.error('Error submitting rating:', error);
      alert(error.response?.data?.message || 'Failed to submit rating');
    }
  };

  const isSubscriptionActive = () => {
    if (!subscription) return false;
    const now = new Date();
    const endDate = new Date(subscription.endDate);
    return subscription.isActive && subscription.paymentStatus === 'completed' && endDate > now;
  };

  const getDaysRemaining = () => {
    if (!subscription) return 0;
    const now = new Date();
    const endDate = new Date(subscription.endDate);
    const diff = endDate.getTime() - now.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  if (loading) {
    return <div className="text-center py-16 text-gray-600">Loading...</div>;
  }

  if (!packageData) {
    return <div className="text-center py-16 text-gray-600">Package not found</div>;
  }

  const expert = typeof packageData.expert === 'object' ? packageData.expert : null;
  const hasActiveSubscription = isSubscriptionActive();

  return (
    <div className="p-8 max-w-7xl mx-auto">
      {/* Package Header */}
      <div className="bg-white p-6 rounded-lg shadow-md mb-6">
        <div className="flex items-start gap-4 mb-4">
          {expert?.avatar ? (
            <img src={expert.avatar} alt={expert.name} className="w-20 h-20 rounded-full object-cover" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-[#2d5016] text-white flex items-center justify-center text-2xl font-bold">
              {expert?.name.charAt(0).toUpperCase() || 'E'}
            </div>
          )}
          <div className="flex-1">
            <div className="flex justify-between items-start">
              <div>
                <h1 className="text-[#2d5016] text-3xl font-bold mb-2">{packageData.title}</h1>
                <p className="text-gray-600 mb-2">
                  by <span className="font-semibold">{expert?.name}</span>
                  {expert?.organizationName && ` - ${expert.organizationName}`}
                </p>
                {packageData.averageRating && packageData.averageRating > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-yellow-500 text-xl">★</span>
                    <span className="font-semibold text-lg">{packageData.averageRating.toFixed(1)}</span>
                    <span className="text-gray-500">({packageData.totalRatings} reviews)</span>
                  </div>
                )}
              </div>
              {expert && (
                <ReportButton
                  referenceType="other"
                  referenceId={packageData._id}
                  reportedUser={expert._id}
                  variant="link"
                />
              )}
            </div>
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold text-[#2d5016]">
              {packageData.currency} {packageData.price.toLocaleString()}
            </p>
            <p className="text-sm text-gray-500">per {packageData.duration} days</p>
          </div>
        </div>

        {packageData.expertise && packageData.expertise.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {packageData.expertise.map((skill, index) => (
              <span key={index} className="bg-green-100 text-green-800 px-3 py-1 rounded text-sm">
                {skill}
              </span>
            ))}
          </div>
        )}

        <div className="flex gap-4">
          {!hasActiveSubscription ? (
            <button
              onClick={handlePurchase}
              disabled={!isAuthenticated || isSubscribing}
              className="bg-[#2d5016] text-white px-6 py-3 rounded hover:bg-[#4a7c2a] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {!isAuthenticated ? 'Login to Purchase' : isSubscribing ? 'Processing...' : 'Purchase Package'}
            </button>
          ) : (
            <>
              <button
                onClick={() => setActiveTab('chat')}
                className="bg-green-600 text-white px-6 py-3 rounded hover:bg-green-700"
              >
                Open Chat ({getDaysRemaining()} days remaining)
              </button>
              <button
                onClick={handleRenew}
                disabled={isRenewing}
                className="bg-[#2d5016] text-white px-6 py-3 rounded hover:bg-[#4a7c2a] disabled:opacity-50"
              >
                {isRenewing ? 'Renewing...' : 'Renew Subscription'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-md">
        <div className="flex border-b border-gray-200">
          <button
            onClick={() => setActiveTab('details')}
            className={`px-6 py-3 font-medium ${activeTab === 'details'
              ? 'text-[#2d5016] border-b-2 border-[#2d5016]'
              : 'text-gray-600 hover:text-[#2d5016]'
              }`}
          >
            Details
          </button>
          {hasActiveSubscription && (
            <button
              onClick={() => setActiveTab('chat')}
              className={`px-6 py-3 font-medium ${activeTab === 'chat'
                ? 'text-[#2d5016] border-b-2 border-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
                }`}
            >
              Chat
            </button>
          )}
          <button
            onClick={() => setActiveTab('reviews')}
            className={`px-6 py-3 font-medium ${activeTab === 'reviews'
              ? 'text-[#2d5016] border-b-2 border-[#2d5016]'
              : 'text-gray-600 hover:text-[#2d5016]'
              }`}
          >
            Reviews ({ratings.length})
          </button>
        </div>

        <div className="p-6">
          {activeTab === 'details' && (
            <div>
              <h2 className="text-xl font-semibold mb-4">Package Description</h2>
              <p className="text-gray-700 whitespace-pre-wrap">{packageData.description}</p>
            </div>
          )}

          {activeTab === 'chat' && hasActiveSubscription && subscription && (
            <Chat subscription={subscription} isActive={hasActiveSubscription} />
          )}

          {activeTab === 'chat' && !hasActiveSubscription && (
            <div className="text-center py-16">
              <p className="text-gray-600 mb-4">Purchase this package to start chatting with the expert.</p>
              <button
                onClick={handlePurchase}
                className="bg-[#2d5016] text-white px-6 py-3 rounded hover:bg-[#4a7c2a]"
              >
                Purchase Package
              </button>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div>
              <h2 className="text-xl font-semibold mb-4">Reviews & Ratings</h2>

              {/* Submit Rating Form */}
              {isAuthenticated && subscription && (
                <div className="bg-gray-50 p-4 rounded-lg mb-6">
                  <h3 className="font-semibold mb-3">Rate this Package</h3>
                  <div className="mb-3">
                    <label className="block text-sm font-medium mb-2">Rating</label>
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          className={`text-2xl ${star <= rating ? 'text-yellow-500' : 'text-gray-300'
                            } hover:text-yellow-500`}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mb-3">
                    <label className="block text-sm font-medium mb-2">Comment (optional)</label>
                    <textarea
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#2d5016]"
                      rows={3}
                    />
                  </div>
                  <button
                    onClick={handleSubmitRating}
                    disabled={rating === 0}
                    className="bg-[#2d5016] text-white px-4 py-2 rounded hover:bg-[#4a7c2a] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Submit Rating
                  </button>
                </div>
              )}

              {/* Ratings List */}
              <div className="space-y-4">
                {ratings.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No reviews yet</p>
                ) : (
                  ratings.map((ratingItem) => (
                    <div key={ratingItem._id} className="border-b border-gray-200 pb-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-3 flex-1">
                          {typeof ratingItem.user === 'object' && ratingItem.user.avatar ? (
                            <img
                              src={ratingItem.user.avatar}
                              alt={ratingItem.user.name}
                              className="w-10 h-10 rounded-full object-cover"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-[#2d5016] text-white flex items-center justify-center font-semibold">
                              {typeof ratingItem.user === 'object' ? ratingItem.user.name.charAt(0).toUpperCase() : 'U'}
                            </div>
                          )}
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold">
                                {typeof ratingItem.user === 'object' ? ratingItem.user.name : 'User'}
                              </p>
                              {typeof ratingItem.user === 'object' && (
                                <ReportButton
                                  referenceType="other"
                                  referenceId={ratingItem._id}
                                  reportedUser={ratingItem.user._id}
                                  variant="icon"
                                  className="text-xs"
                                />
                              )}
                            </div>
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <span
                                  key={star}
                                  className={star <= ratingItem.rating ? 'text-yellow-500' : 'text-gray-300'}
                                >
                                  ★
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                        <span className="text-sm text-gray-500">
                          {new Date(ratingItem.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      {ratingItem.comment && (
                        <p className="text-gray-700 ml-13">{ratingItem.comment}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PackageDetail;


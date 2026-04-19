import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { ExpertPackage, Subscription, PackageRating, DaySlot, TimeRange } from '../../types';
import Chat from '../../components/Chat/Chat';
import ReportButton from '../../components/Report/ReportButton';
import AvatarCircle from '../../components/Common/AvatarCircle';
import { confirmDialog } from '@/lib/confirm-dialog';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';

interface PackageDetailProps {
  isExpertView?: boolean;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Color gradients for packages without images
const colorGradients = [
  'from-[#2d5016] via-[#4a7c2a] to-[#6ba94a]', // Green
  'from-[#b8860b] via-[#d4a017] to-[#f4d03f]', // Yellow/Gold
  'from-[#2d5016] via-[#5a8c3a] to-[#8ab85a]', // Light Green
  'from-[#8b7500] via-[#b8860b] to-[#d4a017]', // Dark Yellow
];

const getGradient = (id?: string): string => {
  if (!id) return colorGradients[0];
  const hash = id.charCodeAt(0) % colorGradients.length;
  return colorGradients[hash];
};

// Convert 24h time string "09:00" to "9:00 AM"
const formatTime = (time: string): string => {
  const [h, m] = time.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
};

const PackageDetail: React.FC<PackageDetailProps> = () => {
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
  const [failedImage, setFailedImage] = useState(false);

  // Availability & booking state
  const [availabilityMode, setAvailabilityMode] = useState<'weekly' | 'specific_date'>('weekly');
  const [availabilitySlots, setAvailabilitySlots] = useState<DaySlot[]>([]);
  const [availabilityDateSlots, setAvailabilityDateSlots] = useState<{ date: string; timeRanges: TimeRange[] }[]>([]);
  const [bookedSlots, setBookedSlots] = useState<any[]>([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<TimeRange | null>(null);
  const [loadingAvailability, setLoadingAvailability] = useState(false);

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
        // Fetch availability after getting expert ID
        const expertId = typeof response.data.data.expert === 'object'
          ? response.data.data.expert._id
          : response.data.data.expert;
        if (expertId) {
          fetchAvailability(expertId);
        }
      }
    } catch (error) {
      console.error('Error fetching package:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAvailability = async (expertId: string) => {
    setLoadingAvailability(true);
    try {
      const response = await api.get(`/availability/${expertId}`);
      if (response.data.success && response.data.data) {
        const data = response.data.data;
        const mode = data.mode || 'weekly';
        setAvailabilityMode(mode);

        if (mode === 'weekly') {
          setAvailabilitySlots(data.slots || []);
          setAvailabilityDateSlots([]);
        } else {
          setAvailabilitySlots([]);
          // Load date slots, filter out past dates
          const today = new Date();
          const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
          const dateSlots = (data.dateSlots || []).map((ds: any) => {
            const d = new Date(ds.date);
            return {
              date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
              timeRanges: ds.timeRanges || [],
            };
          }).filter((ds: any) => ds.date >= todayStr);
          setAvailabilityDateSlots(dateSlots);
        }
      }
    } catch (error) {
      console.error('Error fetching availability:', error);
    } finally {
      setLoadingAvailability(false);
    }
  };

  const fetchBookedSlotsForDate = async (date: string) => {
    if (!packageData) return;
    const expertId = typeof packageData.expert === 'object' ? packageData.expert._id : packageData.expert;
    try {
      const response = await api.get(`/availability/${expertId}/slots?date=${date}`);
      if (response.data.success && response.data.data?.availableSlots) {
        
        const dateEntry = response.data.data.availableSlots.find((s: any) => s.date === date);
        const availableStartTimes = new Set((dateEntry?.timeRanges || []).map((tr: any) => tr.startTime));

        // Get all configured slots for this date
        const allSlots = getSlotsForDate(date);

        const booked = allSlots
          .filter(s => !availableStartTimes.has(s.startTime))
          .map(s => ({ startTime: s.startTime, endTime: s.endTime }));
        setBookedSlots(booked);
      }
    } catch (error) {
      console.error('Error fetching booked slots:', error);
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

  const handleDateChange = (date: string) => {
    setSelectedDate(date);
    setSelectedSlot(null);
    if (date) {
      fetchBookedSlotsForDate(date);
    }
  };

  const isSlotBooked = (startTime: string) => {
    return bookedSlots.some((b: any) => b.startTime === startTime);
  };

  // Helper: get all configured slots for a given date string
  const getSlotsForDate = (date: string): TimeRange[] => {
    if (!date) return [];
    if (availabilityMode === 'weekly') {
      const dayOfWeek = new Date(date + 'T00:00:00').getDay();
      const daySlot = availabilitySlots.find(s => s.dayOfWeek === dayOfWeek);
      return daySlot?.timeRanges || [];
    } else {
      const ds = availabilityDateSlots.find(d => d.date === date);
      return ds?.timeRanges || [];
    }
  };

  const getAvailableSlotsForDate = (): TimeRange[] => {
    return getSlotsForDate(selectedDate);
  };

  // Check if a slot's start time has already passed for today
  const isSlotPast = (startTime: string): boolean => {
    if (!selectedDate) return false;
    const todayStr = (() => {
      const t = new Date();
      return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    })();
    if (selectedDate !== todayStr) return false;
    const now = new Date();
    const [h, m] = startTime.split(':').map(Number);
    const slotStart = new Date();
    slotStart.setHours(h, m, 0, 0);
    return now >= slotStart;
  };

  // Get upcoming dates that have expert availability
  const getAvailableDates = (): { date: string; dayName: string; dayOfWeek: number }[] => {
    if (availabilityMode === 'weekly') {
      if (availabilitySlots.length === 0) return [];
      const availableDays = new Set(availabilitySlots.filter(s => s.timeRanges.length > 0).map(s => s.dayOfWeek));
      const dates: { date: string; dayName: string; dayOfWeek: number }[] = [];
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      const nowTime = new Date();
      for (let i = 0; i < 30; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        if (availableDays.has(d.getDay())) {
          const localDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          // For today, skip if ALL slots are past
          if (localDate === todayStr) {
            const daySlot = availabilitySlots.find(s => s.dayOfWeek === d.getDay());
            const hasNonPastSlot = (daySlot?.timeRanges || []).some(tr => {
              const [h, m] = tr.startTime.split(':').map(Number);
              const slotStart = new Date();
              slotStart.setHours(h, m, 0, 0);
              return nowTime < slotStart;
            });
            if (!hasNonPastSlot) continue; // skip today entirely
          }
          dates.push({ date: localDate, dayName: DAY_NAMES[d.getDay()], dayOfWeek: d.getDay() });
        }
      }
      return dates;
    } else {
      // specific_date mode: return the configured dates directly
      return availabilityDateSlots
        .filter(ds => ds.timeRanges.length > 0)
        .map(ds => {
          const dateObj = new Date(ds.date + 'T00:00:00');
          return {
            date: ds.date,
            dayName: DAY_NAMES[dateObj.getDay()],
            dayOfWeek: dateObj.getDay(),
          };
        });
    }
  };

  const handlePurchase = async () => {
    if (!isAuthenticated) {
      showErrorToast('Please log in to purchase this package.');
      navigate('/login');
      return;
    }

    if (!selectedDate || !selectedSlot) {
      showErrorToast('Please select a date and time slot before purchasing.');
      return;
    }

    const dateStr = new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', {
      weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
    });

    const shouldContinue = await confirmDialog({
      title: 'Continue to package payment?',
      description:
        `NRS ${packageData?.finalPrice?.toLocaleString() || packageData?.price.toLocaleString()} on ${dateStr} at ` +
        `${formatTime(selectedSlot.startTime)} - ${formatTime(selectedSlot.endTime)}. You will be redirected to Khalti.`,
      confirmLabel: 'Continue to payment',
    });

    if (!shouldContinue) {
      return;
    }

    setIsSubscribing(true);
    try {
      const response = await api.post('/payments/initiate-subscription', {
        packageId: id,
        selectedDate,
        selectedDay: new Date(selectedDate + 'T00:00:00').getDay(),
        startTime: selectedSlot.startTime,
        endTime: selectedSlot.endTime,
      });
      if (response.data.success && response.data.data.payment_url) {
        window.location.href = response.data.data.payment_url;
      } else {
        showErrorToast('Failed to initiate payment.');
      }
    } catch (error: any) {
      console.error('Error initiating payment:', error);
      showErrorToast(error.response?.data?.message || 'Failed to initiate payment.');
      setIsSubscribing(false);
    }
  };



  const handleSubmitRating = async () => {
    if (!isAuthenticated) {
      showErrorToast('Please log in to rate this package.');
      return;
    }

    if (rating === 0) {
      showErrorToast('Please select a rating.');
      return;
    }

    try {
      const response = await api.post('/ratings', {
        packageId: id,
        rating,
        comment: comment.trim() || undefined,
      });

      if (response.data.success) {
        showSuccessToast('Rating submitted successfully.');
        setRating(0);
        setComment('');
        fetchRatings();
        fetchPackage();
      }
    } catch (error: any) {
      console.error('Error submitting rating:', error);
      showErrorToast(error.response?.data?.message || 'Failed to submit rating.');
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
  const slotsForDate = getAvailableSlotsForDate();

  return (
    <div className="p-8 max-w-7xl mx-auto">
      {/* Back Button */}
      <button
        onClick={() => navigate(-1)}
        className="mb-6 flex items-center gap-2 text-[#2d5016] hover:text-[#4a7c2a] transition-colors"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        <span className="font-medium">Back</span>
      </button>

      {/* Package Header */}
      <div className="bg-white p-6 rounded-lg shadow-md mb-6">
        <div className="flex items-start gap-4 mb-4">
          <AvatarCircle avatar={expert?.avatar} name={expert?.name || 'E'} size="lg" />
          <div className="flex-1">
            <div className="flex justify-between items-start">
              <div>
                <h1 className="text-[#2d5016] text-3xl font-bold mb-2">{packageData.title}</h1>
                <p className="text-gray-600 mb-2">
                  by <span className="font-semibold">{expert?.name}</span>
                  {expert?.organizationName && ` - ${expert.organizationName}`}
                </p>
                {packageData.averageRating !== undefined && packageData.averageRating > 0 && (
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
              NRS {packageData.finalPrice?.toLocaleString() || packageData.price.toLocaleString()}
            </p>
            <p className="text-sm text-gray-500">{packageData.duration} hour(s) consultation</p>
          </div>
        </div>

        {/* Package Image */}
        {packageData && (
          <div className="relative w-full h-64 rounded-lg mb-4 overflow-hidden">
            {packageData.image && !failedImage ? (
              <img
                src={packageData.image.startsWith('http') ? packageData.image : `http://localhost:5000${packageData.image}`}
                alt={packageData.title}
                className="w-full h-full object-cover"
                onError={() => setFailedImage(true)}
              />
            ) : (
              <div className={`w-full h-full bg-gradient-to-br ${getGradient(packageData._id)} flex items-center justify-center`}>
                <span className="text-white text-6xl font-bold opacity-20">{packageData.title.charAt(0).toUpperCase()}</span>
              </div>
            )}
          </div>
        )}

        {packageData.expertise && packageData.expertise.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {packageData.expertise.map((skill, index) => (
              <span key={index} className="bg-green-100 text-green-800 px-3 py-1 rounded text-sm">
                {skill}
              </span>
            ))}
          </div>
        )}

        {/* Availability & Slot Selection */}
        {!hasActiveSubscription && !(user && expert && user._id === expert._id) && (
          <div className="border border-gray-200 rounded-lg p-4 mb-4 bg-gray-50">
            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
              <h3 className="font-semibold text-[#2d5016]">📅 Select Date & Time Slot</h3>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block"></span> Available</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block"></span> Booked</span>
              </div>
            </div>

            {loadingAvailability ? (
              <p className="text-sm text-gray-500">Loading availability...</p>
            ) : (availabilityMode === 'weekly' ? availabilitySlots.length === 0 : availabilityDateSlots.length === 0) ? (
              <p className="text-sm text-gray-500">No availability set by the expert yet.</p>
            ) : (
              <>
                {/* Available Dates - horizontal scroll */}
                <div className="mb-3">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Available Dates</label>
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {getAvailableDates().map((d) => {
                      const isSelected = selectedDate === d.date;
                      const dateObj = new Date(d.date + 'T00:00:00');
                      return (
                        <button
                          key={d.date}
                          type="button"
                          onClick={() => handleDateChange(d.date)}
                          className={`flex flex-col items-center px-3 py-2 rounded-lg border min-w-[70px] text-xs font-medium transition-colors flex-shrink-0 ${isSelected
                            ? 'bg-[#2d5016] text-white border-[#2d5016]'
                            : 'bg-white text-gray-700 border-gray-300 hover:border-[#2d5016] hover:text-[#2d5016]'
                            }`}
                        >
                          <span className="text-[10px] uppercase opacity-75">{d.dayName.slice(0, 3)}</span>
                          <span className="text-lg font-bold leading-tight">{dateObj.getDate()}</span>
                          <span className="text-[10px] opacity-75">{dateObj.toLocaleDateString('en-US', { month: 'short' })}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Time Slots for selected date */}
                {selectedDate && slotsForDate.length > 0 && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Time Slots for {DAY_NAMES[new Date(selectedDate + 'T00:00:00').getDay()]}</label>
                    <div className="flex flex-wrap gap-2">
                      {slotsForDate.filter(slot => !isSlotPast(slot.startTime)).length === 0 ? (
                        <p className="text-sm text-gray-500 italic">No available slots for this date.</p>
                      ) : (
                        slotsForDate.filter(slot => !isSlotPast(slot.startTime)).map((slot, idx) => {
                          const booked = isSlotBooked(slot.startTime);
                          const isSelected = !booked && selectedSlot?.startTime === slot.startTime && selectedSlot?.endTime === slot.endTime;
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={booked}
                              onClick={() => !booked && setSelectedSlot(slot)}
                              className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors flex items-center gap-2 ${booked
                                ? 'bg-red-50 text-red-400 border-red-200 cursor-not-allowed'
                                : isSelected
                                  ? 'bg-[#2d5016] text-white border-[#2d5016]'
                                  : 'bg-white text-gray-700 border-gray-300 hover:border-[#2d5016] hover:text-[#2d5016]'
                                }`}
                            >
                              <span className={`w-2 h-2 rounded-full ${booked ? 'bg-red-500' : 'bg-green-500'}`}></span>
                              {formatTime(slot.startTime)} - {formatTime(slot.endTime)}
                              {booked && <span className="text-xs font-semibold text-red-500 ml-1">Booked</span>}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        <div className="flex gap-4">
          {user && expert && user._id === expert._id ? (
            <div className="bg-yellow-50 border border-yellow-200 rounded px-4 py-3 text-yellow-800 text-sm">
              ⚠️ You cannot purchase your own package.
            </div>
          ) : !hasActiveSubscription ? (
            <button
              onClick={handlePurchase}
              disabled={!isAuthenticated || isSubscribing || !selectedDate || !selectedSlot}
              className="bg-[#2d5016] text-white px-6 py-3 rounded hover:bg-[#4a7c2a] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {!isAuthenticated ? 'Login to Purchase' : isSubscribing ? 'Processing...' : !selectedDate || !selectedSlot ? 'Select a Slot First' : 'Purchase Package'}
            </button>
          ) : (
            <button
              onClick={() => setActiveTab('chat')}
              className="bg-green-600 text-white px-6 py-3 rounded hover:bg-green-700"
            >
              Open Chat ({getDaysRemaining()} days remaining)
            </button>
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
                          <AvatarCircle
                            avatar={typeof ratingItem.user === 'object' ? ratingItem.user.avatar : undefined}
                            name={typeof ratingItem.user === 'object' ? ratingItem.user.name : 'User'}
                            size="md"
                          />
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

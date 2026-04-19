import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { Booking } from '../../types';
import { getEffectiveMeetingStatus, getEffectiveMeetingStatusLabel } from '../../utils/meetingStatus';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';

const UserMeetings: React.FC = () => {
    const [meetings, setMeetings] = useState<Booking[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<'all' | 'upcoming' | 'ongoing' | 'completed' | 'missed'>('all');
    const [actionLoading, setActionLoading] = useState('');

    // Postpone request modal
    const [showPostponeModal, setShowPostponeModal] = useState(false);
    const [postponeBookingId, setPostponeBookingId] = useState('');
    const [postponeData, setPostponeData] = useState({
        newDate: '',
        newStartTime: '',
        newEndTime: '',
        reason: '',
    });

    useEffect(() => {
        fetchMeetings();
    }, []);

    const fetchMeetings = async () => {
        try {
            const response = await api.get('/bookings/my');
            if (response.data.success) {
                setMeetings(response.data.data);
            }
        } catch (error) {
            console.error('Error fetching meetings:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleRequestPostpone = async () => {
        if (!postponeData.newDate || !postponeData.newStartTime || !postponeData.newEndTime || !postponeData.reason) {
            showErrorToast('Please fill in all fields.');
            return;
        }
        setActionLoading(postponeBookingId);
        try {
            const response = await api.put(`/bookings/${postponeBookingId}/request-postpone`, {
                preferredDate: postponeData.newDate,
                preferredStartTime: postponeData.newStartTime,
                preferredEndTime: postponeData.newEndTime,
                reason: postponeData.reason,
            });
            if (response.data.success) {
                setShowPostponeModal(false);
                setPostponeData({ newDate: '', newStartTime: '', newEndTime: '', reason: '' });
                fetchMeetings();
                showSuccessToast('Postpone request sent to the consultant.');
            }
        } catch (err: any) {
            showErrorToast(err.response?.data?.message || 'Failed to send postpone request.');
        } finally {
            setActionLoading('');
        }
    };


    const filteredMeetings = meetings.filter(m => {
        if (filter === 'all') return true;
        return getEffectiveMeetingStatus(m) === filter;
    });

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
        });
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'upcoming': return 'bg-yellow-50 text-yellow-700 border-yellow-200';
            case 'ongoing': return 'bg-blue-50 text-blue-700 border-blue-200';
            case 'completed': return 'bg-green-50 text-green-700 border-green-200';
            case 'missed': return 'bg-red-50 text-red-700 border-red-200';
            case 'cancelled': return 'bg-gray-100 text-gray-700 border-gray-300';
            default: return 'bg-gray-50 text-gray-700 border-gray-200';
        }
    };

    const getPostponeStatusClass = (status: string) => {
        if (status === 'accepted') return 'bg-green-100 text-green-700';
        if (status === 'rejected') return 'bg-red-100 text-red-700';
        return 'bg-yellow-100 text-yellow-700';
    };

    if (loading) return <div className="p-8 text-center text-gray-600">Loading meetings...</div>;

    return (
        <div className="p-4 sm:p-6 lg:p-8">
            <h1 className="text-2xl font-bold text-gray-800 mb-2">My Meetings</h1>
            <p className="text-gray-500 mb-6">View and manage your consultation meetings</p>

            {/* Filter Tabs */}
            <div className="mb-6 overflow-x-auto pb-1">
                <div className="flex min-w-max gap-2">
                    {(['all', 'upcoming', 'ongoing', 'completed', 'missed'] as const).map(f => (
                        <button
                            key={f}
                            onClick={() => setFilter(f)}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${filter === f
                                ? 'bg-[#2d5016] text-white'
                                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                                }`}
                        >
                            {f.charAt(0).toUpperCase() + f.slice(1)}
                            {f !== 'all' && (
                                <span className="ml-1 text-xs">
                                    ({meetings.filter(m => getEffectiveMeetingStatus(m) === f).length})
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            </div>

            {/* Meetings List */}
            {filteredMeetings.length === 0 ? (
                <div className="bg-white rounded-lg shadow-sm border p-8 text-center text-gray-500">
                    No meetings found.
                </div>
            ) : (
                <div className="space-y-4">
                    {filteredMeetings.map(meeting => (
                        <div key={meeting._id} className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
                            <div className="flex items-start justify-between">
                                <div className="flex-1">
                                    <div className="flex items-center gap-3 mb-2">
                                        <h3 className="font-bold text-gray-800">
                                            {typeof meeting.package === 'object' ? meeting.package.title : 'Package'}
                                        </h3>
                                        {(() => {
                                            const effectiveStatus = getEffectiveMeetingStatus(meeting);
                                            const badgeClass = getStatusBadge(effectiveStatus);
                                            return (
                                                <span className={`px-2 py-0.5 rounded text-xs font-medium border ${badgeClass}`}>
                                                    {getEffectiveMeetingStatusLabel(effectiveStatus)}
                                                </span>
                                            );
                                        })()}
                                        {meeting.postponeCount > 0 && (
                                            <span className="px-2 py-0.5 rounded text-xs bg-orange-50 text-orange-700 border border-orange-200">
                                                Postponed ×{meeting.postponeCount}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-sm text-gray-600">
                                        Expert: <strong>{typeof meeting.expert === 'object' ? meeting.expert.name : 'Expert'}</strong>
                                    </p>
                                    <p className="text-sm text-gray-500 mt-1">
                                        📅 {formatDate(meeting.selectedDate)} &nbsp;⏰ {meeting.startTime} - {meeting.endTime}
                                    </p>
                                    <p className="text-sm text-gray-500 mt-1">
                                        💰 Paid: NRS {meeting.amountPaid?.toLocaleString() || 0}
                                    </p>
                                    {meeting.zoomJoinUrl && !['completed', 'missed', 'cancelled'].includes(getEffectiveMeetingStatus(meeting)) && (
                                        <a
                                            href={meeting.zoomJoinUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 mt-2 text-sm text-blue-600 hover:underline"
                                        >
                                            🔗 Join Zoom Meeting
                                        </a>
                                    )}
                                </div>

                                {/* Action Buttons */}
                                <div className="flex flex-col gap-2 ml-4">
                                    {getEffectiveMeetingStatus(meeting) === 'upcoming' && (() => {
                                        const hasPending = (meeting.postponeHistory || []).some(
                                            p => p.status === 'pending'
                                        );
                                        return hasPending ? (
                                            <button
                                                disabled
                                                className="px-4 py-2 bg-amber-100 text-amber-700 border border-amber-300 rounded-lg text-sm font-medium cursor-not-allowed"
                                            >
                                                Requested (Pending)
                                            </button>
                                        ) : (
                                            <button
                                                onClick={() => {
                                                    setPostponeBookingId(meeting._id);
                                                    setShowPostponeModal(true);
                                                }}
                                                className="px-4 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600 transition-colors"
                                            >
                                                Request Postpone
                                            </button>
                                        );
                                    })()}
                                </div>
                            </div>

                            {/* Postpone History */}
                            {meeting.postponeHistory && meeting.postponeHistory.length > 0 && (
                                <div className="mt-4 pt-3 border-t border-gray-100">
                                    <p className="text-xs font-medium text-gray-500 mb-2">Postpone History:</p>
                                    <div className="space-y-1">
                                        {meeting.postponeHistory.map((entry) => (
                                            <div key={entry._id} className="flex items-center gap-2 text-xs text-gray-500">
                                                <span className={`px-1.5 py-0.5 rounded ${getPostponeStatusClass(entry.status)}`}>{entry.status}</span>
                                                <span>by {entry.postponedBy}</span>
                                                <span>→ {new Date(entry.newDate).toLocaleDateString()}</span>
                                                <span className="text-gray-400">"{entry.reason}"</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Postpone Request Modal */}
            {showPostponeModal && (
                <div className="app-overlay z-50 flex items-center justify-center p-4">
                    <div className="app-modal-panel w-full max-w-lg p-6">
                        <h2 className="mb-4 text-lg font-bold text-[#2d5016]">Request Postponement</h2>
                        <p className="text-sm text-gray-500 mb-4">Your request will be sent to the consultant for approval.</p>
                        <div className="space-y-4">
                            <div>
                                <label htmlFor="postpone-date" className="block text-sm font-medium text-gray-700 mb-1">New Date</label>
                                <input
                                    id="postpone-date"
                                    type="date"
                                    value={postponeData.newDate}
                                    onChange={e => setPostponeData(p => ({ ...p, newDate: e.target.value }))}
                                    className="w-full rounded-xl border border-[#cad8bb] px-3 py-2.5 text-sm shadow-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10"
                                    min={new Date().toISOString().split('T')[0]}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="postpone-start" className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
                                    <input
                                        id="postpone-start"
                                        type="time"
                                        value={postponeData.newStartTime}
                                        onChange={e => setPostponeData(p => ({ ...p, newStartTime: e.target.value }))}
                                        className="w-full rounded-xl border border-[#cad8bb] px-3 py-2.5 text-sm shadow-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="postpone-end" className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
                                    <input
                                        id="postpone-end"
                                        type="time"
                                        value={postponeData.newEndTime}
                                        onChange={e => setPostponeData(p => ({ ...p, newEndTime: e.target.value }))}
                                        className="w-full rounded-xl border border-[#cad8bb] px-3 py-2.5 text-sm shadow-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10"
                                    />
                                </div>
                            </div>
                            <div>
                                <label htmlFor="postpone-reason" className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                                <textarea
                                    id="postpone-reason"
                                    value={postponeData.reason}
                                    onChange={e => setPostponeData(p => ({ ...p, reason: e.target.value }))}
                                    className="w-full rounded-xl border border-[#cad8bb] px-3 py-2.5 text-sm shadow-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10"
                                    rows={3}
                                    placeholder="Why do you need to postpone?"
                                />
                            </div>
                        </div>
                        <div className="flex justify-end gap-3 mt-6">
                            <button
                                onClick={() => setShowPostponeModal(false)}
                                className="rounded-xl border border-[#cad8bb] px-4 py-2 text-[#516149] transition-colors hover:bg-[#eef5e2]"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleRequestPostpone}
                                disabled={!!actionLoading}
                                className="rounded-xl bg-[#c46b1f] px-4 py-2 text-white transition-colors hover:bg-[#a95c1b] disabled:opacity-50"
                            >
                                {actionLoading ? 'Sending...' : 'Send Request'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default UserMeetings;

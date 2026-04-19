import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { Booking } from '../../types';
import { getEffectiveMeetingStatus, getEffectiveMeetingStatusLabel } from '../../utils/meetingStatus';
import { confirmDialog } from '@/lib/confirm-dialog';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';

const getMeetingStartAndEnd = (meeting: Booking) => {
    const meetingDate = new Date(meeting.selectedDate);
    if (Number.isNaN(meetingDate.getTime())) return null;

    const [startHours, startMinutes] = meeting.startTime.split(':').map(Number);
    const [endHours, endMinutes] = meeting.endTime.split(':').map(Number);

    const startDateTime = new Date(meetingDate);
    startDateTime.setHours(startHours || 0, startMinutes || 0, 0, 0);

    const endDateTime = new Date(meetingDate);
    endDateTime.setHours(endHours || 0, endMinutes || 0, 0, 0);

    return { startDateTime, endDateTime };
};

const ExpertMeetings: React.FC = () => {
    const [meetings, setMeetings] = useState<Booking[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState<'all' | 'upcoming' | 'ongoing' | 'completed' | 'missed'>('all');
    const [actionLoading, setActionLoading] = useState('');

    // Postpone modal state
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
            const response = await api.get('/bookings/expert/meetings');
            if (response.data.success) {
                const data = response.data.data;
                // Backend returns { upcoming, past } — merge into single array
                if (Array.isArray(data)) {
                    setMeetings(data);
                } else if (data.upcoming || data.past) {
                    setMeetings([...(data.upcoming || []), ...(data.past || [])]);
                } else {
                    setMeetings([]);
                }
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to fetch meetings');
        } finally {
            setLoading(false);
        }
    };

    const handleStartMeeting = async (bookingId: string) => {
        if (!(await confirmDialog({
            title: 'Start this meeting?',
            description: 'This booking will be marked as ongoing.',
            confirmLabel: 'Start meeting',
        }))) return;
        setActionLoading(bookingId);
        try {
            const response = await api.put(`/bookings/${bookingId}/start-meeting`);
            if (response.data.success) {
                fetchMeetings();
                showSuccessToast('Meeting started.');
            }
        } catch (err: any) {
            showErrorToast(err.response?.data?.message || 'Failed to start meeting.');
        } finally {
            setActionLoading('');
        }
    };

    const handleEndMeeting = async (bookingId: string) => {
        if (!(await confirmDialog({
            title: 'End this meeting?',
            description: 'This booking will be marked as completed.',
            confirmLabel: 'End meeting',
        }))) return;
        setActionLoading(bookingId);
        try {
            const response = await api.put(`/bookings/${bookingId}/end-meeting`);
            if (response.data.success) {
                fetchMeetings();
                showSuccessToast('Meeting completed.');
            }
        } catch (err: any) {
            showErrorToast(err.response?.data?.message || 'Failed to end meeting.');
        } finally {
            setActionLoading('');
        }
    };

    const handlePostpone = async () => {
        if (!postponeData.newDate || !postponeData.newStartTime || !postponeData.newEndTime || !postponeData.reason) {
            showErrorToast('Please fill in all fields.');
            return;
        }
        setActionLoading(postponeBookingId);
        try {
            const response = await api.put(`/bookings/${postponeBookingId}/postpone`, postponeData);
            if (response.data.success) {
                setShowPostponeModal(false);
                setPostponeData({ newDate: '', newStartTime: '', newEndTime: '', reason: '' });
                fetchMeetings();
                showSuccessToast('Postpone request sent.');
            }
        } catch (err: any) {
            showErrorToast(err.response?.data?.message || 'Failed to postpone meeting.');
        } finally {
            setActionLoading('');
        }
    };

    const handlePostponeRequest = async (bookingId: string, entryId: string, action: 'accept' | 'reject') => {
        setActionLoading(entryId);
        try {
            const response = await api.put(`/bookings/${bookingId}/handle-postpone/${entryId}`, { action });
            if (response.data.success) {
                fetchMeetings();
                showSuccessToast(action === 'accept' ? 'Postpone request approved.' : 'Postpone request rejected.');
            }
        } catch (err: any) {
            showErrorToast(err.response?.data?.message || `Failed to ${action} request.`);
        } finally {
            setActionLoading('');
        }
    };

    const canStartMeeting = (meeting: Booking) => {
        if (getEffectiveMeetingStatus(meeting) !== 'upcoming') return false;

        const meetingWindow = getMeetingStartAndEnd(meeting);
        if (!meetingWindow) {
            return false;
        }

        const now = new Date();
        const earliestStart = new Date(meetingWindow.startDateTime.getTime() - 15 * 60 * 1000);

        return now >= earliestStart && now <= meetingWindow.endDateTime;
    };

    const filteredMeetings = meetings.filter(m => {
        if (filter === 'all') return true;
        return getEffectiveMeetingStatus(m) === filter;
    });

    const pendingPostponeRequests = meetings.flatMap(m =>
        (m.postponeHistory || [])
            .filter(p => p.status === 'pending' && p.postponedBy === 'user')
            .map(p => ({ ...p, bookingId: m._id, booking: m }))
    );

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const getMeetingBadgeClass = (meeting: Booking) => {
        const effectiveStatus = getEffectiveMeetingStatus(meeting);
        if (effectiveStatus === 'completed') return 'bg-green-50 text-green-700 border border-green-200';
        if (effectiveStatus === 'ongoing') return 'bg-blue-50 text-blue-700 border border-blue-200';
        if (effectiveStatus === 'missed') return 'bg-red-50 text-red-700 border border-red-200';
        if (effectiveStatus === 'cancelled') return 'bg-gray-100 text-gray-700 border border-gray-300';
        return 'bg-yellow-50 text-yellow-700 border border-yellow-200';
    };

    if (loading) {
        return <div className="p-8 text-center text-gray-600">Loading meetings...</div>;
    }

    return (
        <div className="p-4 sm:p-6 lg:p-8">
            <h1 className="text-2xl font-bold text-gray-800 mb-2">My Meetings</h1>
            <p className="text-gray-500 mb-6">Manage your consultation meetings.</p>

            {/* Pending Postpone Requests Alert */}
            {pendingPostponeRequests.length > 0 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
                    <h3 className="text-yellow-800 font-medium mb-2">
                        📋 {pendingPostponeRequests.length} Pending Postpone Request(s)
                    </h3>
                    {pendingPostponeRequests.map((req) => (
                        <div key={req._id} className="flex items-center justify-between bg-white p-3 rounded border mb-2 last:mb-0">
                            <div>
                                <p className="text-sm text-gray-700">
                                    <strong>{typeof req.booking?.user === 'object' ? req.booking.user.name : 'Client'}</strong> requests to
                                    postpone from <strong>{formatDate(req.oldDate)}</strong> to <strong>{formatDate(req.newDate)}</strong>
                                </p>
                                <p className="text-xs text-gray-500">Reason: {req.reason}</p>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => handlePostponeRequest(req.bookingId, req._id, 'accept')}
                                    disabled={actionLoading === req._id}
                                    className="px-3 py-1 bg-green-600 text-white text-xs rounded hover:bg-green-700 disabled:opacity-50"
                                >
                                    Accept
                                </button>
                                <button
                                    onClick={() => handlePostponeRequest(req.bookingId, req._id, 'reject')}
                                    disabled={actionLoading === req._id}
                                    className="px-3 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700 disabled:opacity-50"
                                >
                                    Reject
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg mb-6">{error}</div>
            )}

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
                        (() => {
                            const effectiveStatus = getEffectiveMeetingStatus(meeting);

                            return (
                                <div key={meeting._id} className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
                                    <div className="flex items-start justify-between">
                                        <div className="flex-1">
                                            <div className="flex items-center gap-3 mb-2">
                                                <h3 className="font-bold text-gray-800">
                                                    {typeof meeting.package === 'object' ? meeting.package.title : 'Package'}
                                                </h3>
                                                {(() => {
                                                    const badgeClass = getMeetingBadgeClass(meeting);
                                                    return (
                                                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${badgeClass}`}>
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
                                                Client: <strong>{typeof meeting.user === 'object' ? (meeting.user.organizationName || meeting.user.name) : 'User'}</strong>
                                            </p>
                                            <p className="text-sm text-gray-500 mt-1">
                                                📅 {formatDate(meeting.selectedDate)} &nbsp;⏰ {meeting.startTime} - {meeting.endTime}
                                            </p>
                                            <p className="text-sm text-gray-500 mt-1">
                                                💰 Earning: NRS {meeting.consultantEarning?.toLocaleString() || 0}
                                            </p>
                                            {meeting.zoomJoinUrl && effectiveStatus !== 'completed' && effectiveStatus !== 'missed' && (
                                                <a
                                                    href={meeting.zoomStartUrl || meeting.zoomJoinUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 mt-2 text-sm text-blue-600 hover:underline"
                                                >
                                                    🔗 Open Zoom Meeting
                                                </a>
                                            )}
                                        </div>

                                        {/* Action Buttons */}
                                        <div className="flex flex-col gap-2 ml-4">
                                            {effectiveStatus === 'upcoming' && (
                                                <>
                                                    <button
                                                        onClick={() => handleStartMeeting(meeting._id)}
                                                        disabled={!canStartMeeting(meeting) || actionLoading === meeting._id}
                                                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${canStartMeeting(meeting)
                                                            ? 'bg-green-600 text-white hover:bg-green-700'
                                                            : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                                            }`}
                                                        title={canStartMeeting(meeting) ? 'Start Meeting' : 'Can start 15 min before scheduled time'}
                                                    >
                                                        {actionLoading === meeting._id ? 'Starting...' : 'Start Meeting'}
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            setPostponeBookingId(meeting._id);
                                                            setShowPostponeModal(true);
                                                        }}
                                                        className="px-4 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600 transition-colors"
                                                    >
                                                        Postpone
                                                    </button>
                                                </>
                                            )}
                                            {effectiveStatus === 'missed' && (
                                                <span className="px-4 py-2 bg-red-50 text-red-600 rounded-lg text-sm font-medium text-center border border-red-200">
                                                    Meeting Missed
                                                </span>
                                            )}
                                            {effectiveStatus === 'ongoing' && (
                                                <button
                                                    onClick={() => handleEndMeeting(meeting._id)}
                                                    disabled={actionLoading === meeting._id}
                                                    className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors disabled:opacity-50"
                                                >
                                                    {actionLoading === meeting._id ? 'Ending...' : 'End Meeting'}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })()
                    ))}
                </div>
            )}

            {/* Postpone Modal */}
            {showPostponeModal && (
                <div className="app-overlay z-50 flex items-center justify-center p-4">
                    <div className="app-modal-panel w-full max-w-lg p-6">
                        <h2 className="mb-4 text-lg font-bold text-[#2d5016]">Postpone Meeting</h2>
                        <div className="space-y-4">
                            <div>
                                <label htmlFor="exp-postpone-date" className="block text-sm font-medium text-gray-700 mb-1">New Date</label>
                                <input
                                    id="exp-postpone-date"
                                    type="date"
                                    value={postponeData.newDate}
                                    onChange={e => setPostponeData(p => ({ ...p, newDate: e.target.value }))}
                                    className="w-full rounded-xl border border-[#cad8bb] px-3 py-2.5 text-sm shadow-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10"
                                    min={new Date().toISOString().split('T')[0]}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="exp-postpone-start" className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
                                    <input
                                        id="exp-postpone-start"
                                        type="time"
                                        value={postponeData.newStartTime}
                                        onChange={e => setPostponeData(p => ({ ...p, newStartTime: e.target.value }))}
                                        className="w-full rounded-xl border border-[#cad8bb] px-3 py-2.5 text-sm shadow-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="exp-postpone-end" className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
                                    <input
                                        id="exp-postpone-end"
                                        type="time"
                                        value={postponeData.newEndTime}
                                        onChange={e => setPostponeData(p => ({ ...p, newEndTime: e.target.value }))}
                                        className="w-full rounded-xl border border-[#cad8bb] px-3 py-2.5 text-sm shadow-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10"
                                    />
                                </div>
                            </div>
                            <div>
                                <label htmlFor="exp-postpone-reason" className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                                <textarea
                                    id="exp-postpone-reason"
                                    value={postponeData.reason}
                                    onChange={e => setPostponeData(p => ({ ...p, reason: e.target.value }))}
                                    className="w-full rounded-xl border border-[#cad8bb] px-3 py-2.5 text-sm shadow-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10"
                                    rows={3}
                                    placeholder="Reason for postponement..."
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
                                onClick={handlePostpone}
                                disabled={!!actionLoading}
                                className="rounded-xl bg-[#c46b1f] px-4 py-2 text-white transition-colors hover:bg-[#a95c1b] disabled:opacity-50"
                            >
                                {actionLoading ? 'Postponing...' : 'Confirm Postpone'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ExpertMeetings;

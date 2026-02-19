import React, { useState, useEffect, useMemo } from 'react';
import api from '../../utils/api';
import { DaySlot, Booking } from '../../types';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const AvailabilityManager: React.FC = () => {
    const [bookings, setBookings] = useState<Booking[]>([]);
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [slots, setSlots] = useState<DaySlot[]>(
        DAY_NAMES.map((_, i) => ({ dayOfWeek: i, timeRanges: [] }))
    );
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
    const [meetingFilter, setMeetingFilter] = useState<'upcoming' | 'past' | 'all'>('upcoming');

    useEffect(() => {
        fetchAvailability();
        fetchBookings();
    }, []);

    const fetchAvailability = async () => {
        setLoading(true);
        try {
            const response = await api.get('/availability/my');
            if (response.data.success && response.data.data) {
                const data = response.data.data;
                setDateFrom(data.dateFrom?.split('T')[0] || '');
                setDateTo(data.dateTo?.split('T')[0] || '');
                const allSlots = DAY_NAMES.map((_, i) => {
                    const saved = (data.slots || []).find((s: DaySlot) => s.dayOfWeek === i);
                    return saved ? saved : { dayOfWeek: i, timeRanges: [] };
                });
                setSlots(allSlots);
            }
        } catch (error) {
            console.error('Error fetching availability:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchBookings = async () => {
        try {
            const response = await api.get('/availability/my/bookings');
            if (response.data.success) {
                setBookings(response.data.data || []);
            }
        } catch (error) {
            console.error('Error fetching bookings:', error);
        }
    };

    const handleSave = async () => {
        if (!dateFrom || !dateTo) {
            alert('Please select date range');
            return;
        }
        const activeDays = slots.filter(s => s.timeRanges.length > 0);
        if (activeDays.length === 0) {
            alert('Please add at least one time slot');
            return;
        }
        setSaving(true);
        try {
            const response = await api.post('/availability', {
                dateFrom,
                dateTo,
                slots: activeDays,
            });
            if (response.data.success) {
                alert('Availability saved successfully!');
            }
        } catch (error: any) {
            alert(error.response?.data?.message || 'Failed to save availability');
        } finally {
            setSaving(false);
        }
    };

    const addTimeRange = (dayOfWeek: number) => {
        setSlots(slots.map(s => {
            if (s.dayOfWeek === dayOfWeek) {
                return { ...s, timeRanges: [...s.timeRanges, { startTime: '09:00', endTime: '10:00' }] };
            }
            return s;
        }));
    };

    const removeTimeRange = (dayOfWeek: number, index: number) => {
        setSlots(slots.map(s => {
            if (s.dayOfWeek === dayOfWeek) {
                return { ...s, timeRanges: s.timeRanges.filter((_: any, i: number) => i !== index) };
            }
            return s;
        }));
    };

    const updateTimeRange = (dayOfWeek: number, index: number, field: 'startTime' | 'endTime', value: string) => {
        setSlots(slots.map(s => {
            if (s.dayOfWeek === dayOfWeek) {
                const updatedRanges = [...s.timeRanges];
                updatedRanges[index] = { ...updatedRanges[index], [field]: value };
                return { ...s, timeRanges: updatedRanges };
            }
            return s;
        }));
    };

    const getBookingsForSlot = (dayOfWeek: number, startTime: string) => {
        return bookings.filter(b => b.selectedDay === dayOfWeek && b.startTime === startTime && b.status !== 'cancelled');
    };

    // Reorder slots starting from today
    const today = new Date();
    const todayDay = today.getDay();
    const orderedSlots = useMemo(() => {
        const reordered: DaySlot[] = [];
        for (let i = 0; i < 7; i++) {
            const dayIndex = (todayDay + i) % 7;
            const slot = slots.find(s => s.dayOfWeek === dayIndex);
            if (slot) reordered.push(slot);
        }
        return reordered;
    }, [slots, todayDay]);

    // Get next occurrence of a day of week from today
    const getNextDateForDay = (dayOfWeek: number): Date => {
        const d = new Date(today);
        d.setHours(0, 0, 0, 0);
        const diff = (dayOfWeek - d.getDay() + 7) % 7;
        d.setDate(d.getDate() + diff);
        return d;
    };

    // Check if a booking's meeting time has passed
    const isBookingPast = (b: Booking): boolean => {
        const bookingDate = new Date(b.selectedDate);
        const [hours, minutes] = b.endTime.split(':').map(Number);
        bookingDate.setHours(hours, minutes, 0, 0);
        return bookingDate < new Date();
    };

    // Get booking status dynamically
    const getBookingStatus = (b: Booking): { label: string; color: string; bgColor: string } => {
        const now = new Date();
        const bookingDate = new Date(b.selectedDate);
        const [startH, startM] = b.startTime.split(':').map(Number);
        const [endH, endM] = b.endTime.split(':').map(Number);

        const startDateTime = new Date(bookingDate);
        startDateTime.setHours(startH, startM, 0, 0);
        const endDateTime = new Date(bookingDate);
        endDateTime.setHours(endH, endM, 0, 0);

        if (b.status === 'cancelled') {
            return { label: 'Cancelled', color: 'text-red-700', bgColor: 'bg-red-100' };
        }
        if (now > endDateTime) {
            return { label: 'Completed', color: 'text-blue-700', bgColor: 'bg-blue-100' };
        }
        if (now >= startDateTime && now <= endDateTime) {
            return { label: 'In Progress', color: 'text-orange-700', bgColor: 'bg-orange-100' };
        }
        // Upcoming
        return { label: 'Upcoming', color: 'text-green-700', bgColor: 'bg-green-100' };
    };

    // Filter and sort bookings based on selected filter
    const filteredBookings = useMemo(() => {
        let filtered = bookings.filter(b => b.status !== 'cancelled');
        if (meetingFilter === 'upcoming') {
            filtered = filtered.filter(b => !isBookingPast(b));
        } else if (meetingFilter === 'past') {
            filtered = filtered.filter(b => isBookingPast(b));
        }
        return filtered.sort((a, b) => {
            const dateA = new Date(a.selectedDate);
            const dateB = new Date(b.selectedDate);
            // Past: most recent first; Upcoming/All: soonest first
            if (meetingFilter === 'past') {
                if (dateA.getTime() !== dateB.getTime()) return dateB.getTime() - dateA.getTime();
                return b.startTime.localeCompare(a.startTime);
            }
            if (dateA.getTime() !== dateB.getTime()) return dateA.getTime() - dateB.getTime();
            return a.startTime.localeCompare(b.startTime);
        });
    }, [bookings, meetingFilter]);

    if (loading) {
        return <div className="text-center py-8">Loading availability...</div>;
    }

    return (
        <div className="space-y-6">
            {/* Header with Legend */}
            <div className="bg-white rounded-lg shadow-md p-6">
                <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
                    <div>
                        <h2 className="text-xl font-bold text-[#2d5016]">📅 Weekly Schedule</h2>
                        <p className="text-xs text-gray-400 mt-0.5">Starting from today ({DAY_NAMES[todayDay]}, {today.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})</p>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                        <div className="flex items-center gap-1.5">
                            <span className="w-3 h-3 rounded-full bg-green-500 inline-block"></span>
                            <span className="text-gray-600">Available</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <span className="w-3 h-3 rounded-full bg-red-500 inline-block"></span>
                            <span className="text-gray-600">Booked</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <span className="w-3 h-3 rounded-full bg-gray-300 inline-block"></span>
                            <span className="text-gray-600">No Slots</span>
                        </div>
                    </div>
                </div>

                {/* Date Range */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                    <div>
                        <label className="block text-gray-700 text-sm font-medium mb-1">Available From</label>
                        <input
                            type="date"
                            value={dateFrom}
                            onChange={(e) => setDateFrom(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#2d5016] text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-gray-700 text-sm font-medium mb-1">Available Until</label>
                        <input
                            type="date"
                            value={dateTo}
                            onChange={(e) => setDateTo(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#2d5016] text-sm"
                        />
                    </div>
                </div>

                {/* Weekly Table — starts from today */}
                <div className="border border-gray-200 rounded-lg overflow-hidden">
                    {orderedSlots.map((slot) => {
                        const hasSlots = slot.timeRanges.length > 0;
                        const isToday = slot.dayOfWeek === todayDay;
                        const nextDate = getNextDateForDay(slot.dayOfWeek);
                        return (
                            <div
                                key={slot.dayOfWeek}
                                className={`flex items-start border-b border-gray-200 last:border-b-0 ${isToday ? 'bg-green-50/50' : hasSlots ? 'bg-white' : 'bg-gray-50'
                                    }`}
                            >
                                {/* Day Column */}
                                <div className="w-36 flex-shrink-0 p-3 border-r border-gray-200">
                                    <div className="flex items-center gap-1.5">
                                        <div className="font-semibold text-gray-800 text-sm">{DAY_NAMES[slot.dayOfWeek]}</div>
                                        {isToday && (
                                            <span className="text-[10px] bg-[#2d5016] text-white px-1.5 py-0.5 rounded font-medium">TODAY</span>
                                        )}
                                    </div>
                                    <div className="text-xs text-gray-400 mt-0.5">
                                        {nextDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                    </div>
                                    <div className={`w-2 h-2 rounded-full mt-1.5 ${hasSlots ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                                </div>

                                {/* Slots Column */}
                                <div className="flex-1 p-3">
                                    {slot.timeRanges.length === 0 ? (
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm text-gray-400 italic">No time slots set</span>
                                            <button
                                                type="button"
                                                onClick={() => addTimeRange(slot.dayOfWeek)}
                                                className="text-xs text-[#2d5016] hover:text-[#4a7c2a] font-medium px-2 py-1 border border-[#2d5016] rounded hover:bg-green-50 transition-colors"
                                            >
                                                + Add Slot
                                            </button>
                                        </div>
                                    ) : (
                                        <div>
                                            <div className="flex flex-wrap gap-2 mb-2">
                                                {slot.timeRanges.map((tr: any, idx: number) => {
                                                    const slotBookings = getBookingsForSlot(slot.dayOfWeek, tr.startTime);
                                                    const isBooked = slotBookings.length > 0;
                                                    return (
                                                        <div
                                                            key={idx}
                                                            className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-sm ${isBooked
                                                                ? 'bg-red-50 border-red-200'
                                                                : 'bg-green-50 border-green-200'
                                                                }`}
                                                        >
                                                            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${isBooked ? 'bg-red-500' : 'bg-green-500'}`}></span>
                                                            <input
                                                                type="time"
                                                                value={tr.startTime}
                                                                onChange={(e) => updateTimeRange(slot.dayOfWeek, idx, 'startTime', e.target.value)}
                                                                className="bg-transparent border-none text-xs w-20 focus:outline-none"
                                                                disabled={isBooked}
                                                            />
                                                            <span className="text-gray-400 text-xs">→</span>
                                                            <input
                                                                type="time"
                                                                value={tr.endTime}
                                                                onChange={(e) => updateTimeRange(slot.dayOfWeek, idx, 'endTime', e.target.value)}
                                                                className="bg-transparent border-none text-xs w-20 focus:outline-none"
                                                                disabled={isBooked}
                                                            />
                                                            {isBooked ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setSelectedBooking(slotBookings[0])}
                                                                    className="text-red-600 text-xs font-medium hover:underline ml-1"
                                                                >
                                                                    Booked
                                                                </button>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => removeTimeRange(slot.dayOfWeek, idx)}
                                                                    className="text-gray-400 hover:text-red-500 text-xs ml-1"
                                                                >
                                                                    ✕
                                                                </button>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => addTimeRange(slot.dayOfWeek)}
                                                className="text-xs text-[#2d5016] hover:underline"
                                            >
                                                + Add Slot
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Save Button */}
                <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="mt-4 bg-[#2d5016] text-white px-6 py-2 rounded hover:bg-[#4a7c2a] disabled:opacity-50 w-full md:w-auto"
                >
                    {saving ? 'Saving...' : 'Save Availability'}
                </button>
            </div>

            {/* Meetings Section */}
            <div className="bg-white rounded-lg shadow-md p-6">
                <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
                    <h3 className="text-lg font-bold text-[#2d5016]">📋 Meetings</h3>
                    <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-0.5">
                        {(['upcoming', 'past', 'all'] as const).map((f) => (
                            <button
                                key={f}
                                onClick={() => setMeetingFilter(f)}
                                className={`px-3 py-1 rounded text-xs font-medium transition-colors capitalize ${meetingFilter === f
                                    ? 'bg-[#2d5016] text-white shadow-sm'
                                    : 'text-gray-600 hover:text-gray-800'
                                    }`}
                            >
                                {f}
                            </button>
                        ))}
                    </div>
                </div>

                {filteredBookings.length === 0 ? (
                    <p className="text-sm text-gray-400 italic text-center py-4">
                        {meetingFilter === 'upcoming' ? 'No upcoming meetings' : meetingFilter === 'past' ? 'No past meetings' : 'No meetings found'}
                    </p>
                ) : (
                    <div className="space-y-3">
                        {filteredBookings.map((b) => {
                            const status = getBookingStatus(b);
                            const bookingDate = new Date(b.selectedDate);
                            const todayDate = new Date();
                            todayDate.setHours(0, 0, 0, 0);
                            const isBookingToday = bookingDate.toDateString() === todayDate.toDateString();
                            const diffDays = Math.ceil((bookingDate.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24));

                            return (
                                <div
                                    key={b._id}
                                    onClick={() => setSelectedBooking(b)}
                                    className={`flex items-center gap-4 p-3 rounded-lg border cursor-pointer transition-all hover:shadow-sm ${status.label === 'In Progress'
                                        ? 'border-orange-300 bg-orange-50 hover:bg-orange-100 ring-1 ring-orange-200'
                                        : isBookingToday
                                            ? 'border-green-300 bg-green-50 hover:bg-green-100'
                                            : 'border-gray-200 bg-white hover:bg-gray-50'
                                        }`}
                                >
                                    {/* Day Badge */}
                                    <div className={`w-12 h-12 rounded-lg flex flex-col items-center justify-center text-white text-xs font-bold flex-shrink-0 ${status.label === 'In Progress' ? 'bg-orange-500' :
                                        isBookingToday ? 'bg-green-500' : 'bg-[#2d5016]'
                                        }`}>
                                        <span className="text-[10px] leading-none">{DAY_SHORT[b.selectedDay]}</span>
                                        <span className="text-sm leading-none mt-0.5">{bookingDate.getDate()}</span>
                                    </div>

                                    {/* Info */}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="font-medium text-gray-800 text-sm">{(b.user as any)?.name || 'User'}</span>
                                            <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${status.bgColor} ${status.color}`}>
                                                {status.label}
                                            </span>
                                            {isBookingToday && status.label !== 'In Progress' && (
                                                <span className="text-[10px] text-green-700 bg-green-200 px-1.5 py-0.5 rounded font-medium">TODAY</span>
                                            )}
                                            {!isBookingToday && diffDays <= 3 && (
                                                <span className="text-[10px] text-gray-500">in {diffDays} day{diffDays > 1 ? 's' : ''}</span>
                                            )}
                                        </div>
                                        <div className="text-xs text-gray-500 mt-0.5">
                                            {bookingDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                            {' · '}
                                            {b.startTime} - {b.endTime}
                                            {' · '}
                                            {(b.package as any)?.title || 'Package'}
                                        </div>
                                    </div>

                                    {/* Zoom Button */}
                                    {b.zoomStartUrl && (
                                        <a
                                            href={b.zoomStartUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={`text-xs text-white px-3 py-1.5 rounded flex-shrink-0 transition-colors ${status.label === 'In Progress'
                                                ? 'bg-orange-600 hover:bg-orange-700 animate-pulse'
                                                : 'bg-blue-600 hover:bg-blue-700'
                                                }`}
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            {status.label === 'In Progress' ? '🔴 Join Now' : 'Start Zoom'}
                                        </a>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Booking Detail Modal */}
            {selectedBooking && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
                        <h3 className="text-lg font-bold mb-4">📋 Meeting Details</h3>
                        <div className="space-y-2 text-sm">
                            <p><strong>User:</strong> {(selectedBooking.user as any)?.name || 'N/A'}</p>
                            <p><strong>Email:</strong> {(selectedBooking.user as any)?.email || 'N/A'}</p>
                            <p><strong>Package:</strong> {(selectedBooking.package as any)?.title || 'N/A'}</p>
                            <p><strong>Date:</strong> {new Date(selectedBooking.selectedDate).toLocaleDateString('en-US', {
                                weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
                            })}</p>
                            <p><strong>Time:</strong> {selectedBooking.startTime} - {selectedBooking.endTime}</p>
                            <p><strong>Status:</strong>{' '}
                                {(() => {
                                    const s = getBookingStatus(selectedBooking);
                                    return <span className={`px-2 py-0.5 rounded text-xs font-medium ${s.bgColor} ${s.color}`}>{s.label}</span>;
                                })()}
                            </p>
                            {selectedBooking.zoomJoinUrl && (
                                <>
                                    <p><strong>Zoom Join Link:</strong>{' '}
                                        <a href={selectedBooking.zoomJoinUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline break-all">
                                            {selectedBooking.zoomJoinUrl}
                                        </a>
                                    </p>
                                    {selectedBooking.zoomStartUrl && (
                                        <p><strong>Zoom Start (Host):</strong>{' '}
                                            <a href={selectedBooking.zoomStartUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                                                Start Meeting
                                            </a>
                                        </p>
                                    )}
                                    {selectedBooking.zoomPassword && (
                                        <p><strong>Password:</strong> {selectedBooking.zoomPassword}</p>
                                    )}
                                </>
                            )}
                        </div>
                        <button
                            onClick={() => setSelectedBooking(null)}
                            className="mt-4 bg-gray-200 text-gray-700 px-4 py-2 rounded hover:bg-gray-300 w-full"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AvailabilityManager;

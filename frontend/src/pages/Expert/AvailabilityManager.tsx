import React, { useState, useEffect, useMemo } from 'react';
import api from '../../utils/api';
import { DaySlot, Booking } from '../../types';
import { showAlertToast } from '@/lib/feedback';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface DateSlot {
    date: string; // YYYY-MM-DD
    timeRanges: { startTime: string; endTime: string }[];
}

const AvailabilityManager: React.FC = () => {

    const [mode, setMode] = useState<'weekly' | 'specific_date'>('weekly');
    const [bookings, setBookings] = useState<Booking[]>([]);

    // Weekly mode state
    const [slots, setSlots] = useState<DaySlot[]>(
        DAY_NAMES.map((_, i) => ({ dayOfWeek: i, timeRanges: [] }))
    );

    // Specific date mode state
    const [dateSlots, setDateSlots] = useState<DateSlot[]>([]);
    const [newDate, setNewDate] = useState('');
    const [newStartTime, setNewStartTime] = useState('09:00');
    const [newEndTime, setNewEndTime] = useState('10:00');

    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const today = new Date();
    const todayDay = today.getDay();

    // Tomorrow's date string for the date picker min
    const tomorrowStr = useMemo(() => {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }, []);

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
                setMode(data.mode || 'weekly');

                const allSlots = DAY_NAMES.map((_, i) => {
                    const saved = (data.slots || []).find((s: DaySlot) => s.dayOfWeek === i);
                    return saved ? saved : { dayOfWeek: i, timeRanges: [] };
                });
                setSlots(allSlots);

                const today = new Date();
                const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
                const loadedDateSlots = (data.dateSlots || [])
                    .map((ds: any) => {
                        const d = new Date(ds.date);
                        return {
                            date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
                            timeRanges: ds.timeRanges || [],
                        };
                    })
                    .filter((ds: DateSlot) => ds.date >= todayStr);
                setDateSlots(loadedDateSlots);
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

    // ── Save ──
    const handleSave = async () => {
        if (mode === 'weekly') {
            const activeDays = slots.filter(s => s.timeRanges.length > 0);
            if (activeDays.length === 0) {
                showAlertToast('Please add at least one time slot');
                return;
            }
            for (const slot of activeDays) {
                for (const tr of slot.timeRanges) {
                    if (tr.startTime >= tr.endTime) {
                        showAlertToast(`Invalid time range on ${DAY_NAMES[slot.dayOfWeek]}: start must be before end`);
                        return;
                    }
                }
            }
            setSaving(true);
            try {
                const response = await api.post('/availability', { mode: 'weekly', slots: activeDays });
                if (response.data.success) showAlertToast('Weekly availability saved successfully!');
            } catch (error: any) {
                showAlertToast(error.response?.data?.message || 'Failed to save availability');
            } finally {
                setSaving(false);
            }
        } else {
            if (dateSlots.length === 0) {
                showAlertToast('Please add at least one date with time slots');
                return;
            }
            setSaving(true);
            try {
                const response = await api.post('/availability', {
                    mode: 'specific_date',
                    dateSlots: dateSlots.map(ds => ({ date: ds.date, timeRanges: ds.timeRanges })),
                });
                if (response.data.success) showAlertToast('Date-specific availability saved successfully!');
            } catch (error: any) {
                showAlertToast(error.response?.data?.message || 'Failed to save availability');
            } finally {
                setSaving(false);
            }
        }
    };

    // ── Weekly slot helpers ──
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
                const updated = s.timeRanges.map((tr: any, i: number) =>
                    i === index ? { ...tr, [field]: value } : tr
                );
                return { ...s, timeRanges: updated };
            }
            return s;
        }));
    };

    const getBookingsForSlot = (dayOfWeek: number, startTime: string) => {
        // Only match bookings for the NEXT occurrence of this day of week
        const nextDate = getNextDateForDay(dayOfWeek);
        // Use local date parts (not UTC) to avoid timezone mismatch
        const nextDateStr = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}-${String(nextDate.getDate()).padStart(2, '0')}`;
        return bookings.filter(b => {
            if (b.selectedDay !== dayOfWeek || b.startTime !== startTime || b.status === 'cancelled') return false;
            const bd = new Date(b.selectedDate);
            const bookingDateStr = `${bd.getFullYear()}-${String(bd.getMonth() + 1).padStart(2, '0')}-${String(bd.getDate()).padStart(2, '0')}`;
            return bookingDateStr === nextDateStr;
        });
    };

    // Reorder weekly slots starting from today
    const orderedSlots = useMemo(() => {
        const reordered: DaySlot[] = [];
        for (let i = 0; i < 7; i++) {
            const dayIndex = (todayDay + i) % 7;
            const slot = slots.find(s => s.dayOfWeek === dayIndex);
            if (slot) reordered.push(slot);
        }
        return reordered;
    }, [slots, todayDay]);

    const getNextDateForDay = (dayOfWeek: number): Date => {
        const d = new Date(today);
        d.setHours(0, 0, 0, 0);
        const diff = (dayOfWeek - d.getDay() + 7) % 7;
        d.setDate(d.getDate() + diff);
        return d;
    };

    // ── Specific-date helpers ──
    const addDateSlot = () => {
        if (!newDate) { showAlertToast('Please select a date'); return; }
        if (newStartTime >= newEndTime) { showAlertToast('Start time must be before end time'); return; }
        setDateSlots(prev => {
            const existing = prev.find(ds => ds.date === newDate);
            if (existing) {
                return prev.map(ds =>
                    ds.date === newDate
                        ? { ...ds, timeRanges: [...ds.timeRanges, { startTime: newStartTime, endTime: newEndTime }] }
                        : ds
                );
            }
            return [...prev, { date: newDate, timeRanges: [{ startTime: newStartTime, endTime: newEndTime }] }]
                .sort((a, b) => a.date.localeCompare(b.date));
        });
        setNewStartTime('09:00');
        setNewEndTime('10:00');
    };

    const removeDateSlot = (date: string, trIndex: number) => {
        setDateSlots(prev =>
            prev.map(ds => ds.date === date ? { ...ds, timeRanges: ds.timeRanges.filter((_, i) => i !== trIndex) } : ds)
                .filter(ds => ds.timeRanges.length > 0)
        );
    };

    const removeEntireDate = (date: string) => {
        setDateSlots(prev => prev.filter(ds => ds.date !== date));
    };

    if (loading) return <div className="text-center py-8">Loading availability...</div>;

    return (
        <div className="space-y-6">
            {/* ── Mode Toggle + Availability ── */}
            <div className="bg-white rounded-lg shadow-md p-6">
                <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
                    <div>
                        <h2 className="text-xl font-bold text-[#2d5016]">📅 Manage Availability</h2>
                        <p className="text-xs text-gray-400 mt-0.5">Choose how you want to schedule your available time slots</p>
                    </div>
                    <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
                        <button
                            onClick={() => setMode('weekly')}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${mode === 'weekly' ? 'bg-[#2d5016] text-white shadow-sm' : 'text-gray-600 hover:text-gray-800'}`}
                        >
                            📆 By Day (Weekly)
                        </button>
                        <button
                            onClick={() => setMode('specific_date')}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${mode === 'specific_date' ? 'bg-[#2d5016] text-white shadow-sm' : 'text-gray-600 hover:text-gray-800'}`}
                        >
                            📅 By Date
                        </button>
                    </div>
                </div>

                {mode === 'weekly' ? (
                    <>
                        <div className="flex items-center gap-4 text-sm mb-3">
                            <p className="text-gray-500">Recurring weekly slots. Status: </p>
                            <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-green-500 inline-block"></span><span className="text-gray-600">Open</span></div>
                            <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-red-500 inline-block"></span><span className="text-gray-600">Booked</span></div>
                        </div>
                        <div className="border border-gray-200 rounded-lg overflow-hidden">
                            {orderedSlots.map((slot) => {
                                const hasSlots = slot.timeRanges.length > 0;
                                const isToday = slot.dayOfWeek === todayDay;
                                const nextDate = getNextDateForDay(slot.dayOfWeek);
                                return (
                                    <div key={slot.dayOfWeek} className={`flex items-start border-b border-gray-200 last:border-b-0 ${isToday ? 'bg-green-50/50' : hasSlots ? 'bg-white' : 'bg-gray-50'}`}>
                                        {/* Day Column */}
                                        <div className="w-36 flex-shrink-0 p-3 border-r border-gray-200">
                                            <div className="flex items-center gap-1.5">
                                                <div className="font-semibold text-gray-800 text-sm">{DAY_NAMES[slot.dayOfWeek]}</div>
                                                {isToday && <span className="text-[10px] bg-[#2d5016] text-white px-1.5 py-0.5 rounded font-medium">TODAY</span>}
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
                                                    <button type="button" onClick={() => addTimeRange(slot.dayOfWeek)}
                                                        className="text-xs text-[#2d5016] hover:text-[#4a7c2a] font-medium px-2 py-1 border border-[#2d5016] rounded hover:bg-green-50 transition-colors">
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
                                                                <div key={idx} className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm ${isBooked ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
                                                                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${isBooked ? 'bg-red-500' : 'bg-green-500'}`}></span>
                                                                    {isBooked ? (
                                                                        <span className="text-xs font-medium text-gray-700">{tr.startTime} → {tr.endTime}</span>
                                                                    ) : (
                                                                        <div className="flex items-center gap-1">
                                                                            <input
                                                                                type="time"
                                                                                value={tr.startTime}
                                                                                onChange={e => updateTimeRange(slot.dayOfWeek, idx, 'startTime', e.target.value)}
                                                                                className="text-xs font-medium text-gray-700 bg-transparent border border-gray-300 rounded px-1 py-0.5 w-[80px] focus:outline-none focus:ring-1 focus:ring-[#2d5016] focus:border-[#2d5016]"
                                                                            />
                                                                            <span className="text-gray-400 text-xs">→</span>
                                                                            <input
                                                                                type="time"
                                                                                value={tr.endTime}
                                                                                onChange={e => updateTimeRange(slot.dayOfWeek, idx, 'endTime', e.target.value)}
                                                                                className="text-xs font-medium text-gray-700 bg-transparent border border-gray-300 rounded px-1 py-0.5 w-[80px] focus:outline-none focus:ring-1 focus:ring-[#2d5016] focus:border-[#2d5016]"
                                                                            />
                                                                        </div>
                                                                    )}
                                                                    {isBooked ? (
                                                                        <span className="px-2 py-0.5 rounded text-xs font-semibold bg-red-100 text-red-700 border border-red-200">
                                                                            Booked
                                                                        </span>
                                                                    ) : (
                                                                        <>
                                                                            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-green-100 text-green-700 border border-green-200">
                                                                                Open
                                                                            </span>
                                                                            <button type="button" onClick={() => removeTimeRange(slot.dayOfWeek, idx)}
                                                                                className="text-gray-400 hover:text-red-500 text-xs ml-0.5">
                                                                                ✕
                                                                            </button>
                                                                        </>
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                    <button type="button" onClick={() => addTimeRange(slot.dayOfWeek)}
                                                        className="text-xs text-[#2d5016] hover:underline">
                                                        + Add Slot
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                ) : (
                    <>
                        <p className="text-sm text-gray-500 mb-3">
                            Add time slots for specific dates. Each date is independent — availability doesn't repeat automatically.
                        </p>
                        {/* Add new date slot form */}
                        <div className="bg-gray-50 rounded-lg p-4 mb-4 border border-gray-200">
                            <h4 className="text-sm font-medium text-gray-700 mb-3">Add a Time Slot</h4>
                            <div className="flex flex-wrap items-end gap-3">
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Date</label>
                                    <input type="date" value={newDate} onChange={e => setNewDate(e.target.value)} min={tomorrowStr}
                                        className="px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]" />
                                </div>
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">Start Time</label>
                                    <input type="time" value={newStartTime} onChange={e => setNewStartTime(e.target.value)}
                                        className="px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]" />
                                </div>
                                <div>
                                    <label className="block text-xs text-gray-500 mb-1">End Time</label>
                                    <input type="time" value={newEndTime} onChange={e => setNewEndTime(e.target.value)}
                                        className="px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]" />
                                </div>
                                <button type="button" onClick={addDateSlot}
                                    className="px-4 py-2 bg-[#2d5016] text-white text-sm rounded hover:bg-[#4a7c2a] transition-colors">
                                    + Add Slot
                                </button>
                            </div>
                        </div>

                        {dateSlots.length === 0 ? (
                            <div className="text-center py-6 text-gray-400 italic text-sm border border-dashed border-gray-300 rounded-lg">
                                No date-specific slots added yet. Use the form above to add available dates.
                            </div>
                        ) : (
                            <div className="border border-gray-200 rounded-lg overflow-hidden">
                                {dateSlots.map(ds => {
                                    const dateObj = new Date(ds.date + 'T00:00:00');
                                    const dayName = DAY_NAMES[dateObj.getDay()];
                                    const formatted = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                                    return (
                                        <div key={ds.date} className="flex items-start border-b border-gray-200 last:border-b-0 bg-white">
                                            <div className="w-44 flex-shrink-0 p-3 border-r border-gray-200">
                                                <div className="font-semibold text-gray-800 text-sm">{dayName}</div>
                                                <div className="text-xs text-gray-500 mt-0.5">{formatted}</div>
                                                <button type="button" onClick={() => removeEntireDate(ds.date)}
                                                    className="text-xs text-red-500 hover:underline mt-1">
                                                    Remove Date
                                                </button>
                                            </div>
                                            <div className="flex-1 p-3">
                                                <div className="flex flex-wrap gap-2">
                                                    {ds.timeRanges.map((tr, idx) => (
                                                        <div key={idx} className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border bg-green-50 border-green-200 text-sm">
                                                            <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0"></span>
                                                            <span className="text-xs">{tr.startTime}</span>
                                                            <span className="text-gray-400 text-xs">→</span>
                                                            <span className="text-xs">{tr.endTime}</span>
                                                            <button type="button" onClick={() => removeDateSlot(ds.date, idx)}
                                                                className="text-gray-400 hover:text-red-500 text-xs ml-1">✕</button>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}

                {/* Save Button */}
                <button type="button" onClick={handleSave} disabled={saving}
                    className="mt-4 bg-[#2d5016] text-white px-6 py-2 rounded hover:bg-[#4a7c2a] disabled:opacity-50 w-full md:w-auto">
                    {saving ? 'Saving...' : 'Save Availability'}
                </button>
            </div>

        </div>
    );
};

export default AvailabilityManager;

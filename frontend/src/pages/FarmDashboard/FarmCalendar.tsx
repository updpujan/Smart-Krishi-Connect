import React, { useState, useEffect } from 'react';
import api from '../../utils/api';

interface FarmEvent {
  _id?: string;
  title: string;
  date: string;
  type: 'planting' | 'harvesting' | 'irrigation' | 'fertilizing' | 'spraying' | 'maintenance' | 'other';
  notes?: string;
  field?: string;
}

const eventColors: Record<string, string> = {
  planting:    'bg-green-100 text-green-700 border-green-200',
  harvesting:  'bg-yellow-100 text-yellow-700 border-yellow-200',
  irrigation:  'bg-blue-100 text-blue-700 border-blue-200',
  fertilizing: 'bg-orange-100 text-orange-700 border-orange-200',
  spraying:    'bg-purple-100 text-purple-700 border-purple-200',
  maintenance: 'bg-gray-100 text-gray-600 border-gray-200',
  other:       'bg-pink-100 text-pink-700 border-pink-200',
};

const eventIcons: Record<string, string> = {
  planting: '🌱', harvesting: '🌾', irrigation: '💧',
  fertilizing: '💊', spraying: '🧪', maintenance: '🔧', other: '📌',
};

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

const formatDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getEventDateKey = (date?: string) => date?.slice(0, 10) || '';

const emptyForm = {
  title: '',
  date: formatDateKey(new Date()),
  type: 'other' as FarmEvent['type'],
  notes: '',
  field: '',
};

const FarmCalendar: React.FC = () => {
  const today = new Date();
  const todayKey = formatDateKey(today);
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [events, setEvents] = useState<FarmEvent[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    void fetchEvents();
  }, []);

  const fetchEvents = async () => {
    try {
      const res = await api.get('/farm/calendar');
      if (res.data.success) {
        setEvents(res.data.data || []);
        setError('');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Could not load calendar events.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/farm/calendar', form);
      setError('');
      setShowForm(false);
      setForm(emptyForm);
      await fetchEvents();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Could not save event. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string | undefined) => {
    if (!id || !window.confirm('Delete this event?')) return;
    try {
      await api.delete(`/farm/calendar/${id}`);
      setError('');
      setEvents(prev => prev.filter(e => e._id !== id));
    } catch (err: any) {
      setError(err.response?.data?.message || 'Could not delete event. Please try again.');
    }
  };

  // Calendar grid
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const eventsOnDate = (day: number) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return events.filter(e => getEventDateKey(e.date) === dateStr);
  };

  const selectedEvents = selectedDate ? events.filter(e => getEventDateKey(e.date) === selectedDate) : [];

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1); };

  const upcoming = events
    .filter(e => getEventDateKey(e.date) >= todayKey)
    .sort((a, b) => getEventDateKey(a.date).localeCompare(getEventDateKey(b.date)))
    .slice(0, 5);

  return (
    <div className="page-shell space-y-6 2xl:space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#2d5016] flex items-center gap-2">📅 Farm Calendar</h1>
          <p className="text-gray-500 text-sm mt-1">Schedule and track farming activities.</p>
        </div>
        <button onClick={() => { setError(''); setShowForm(true); setForm({ ...emptyForm, date: selectedDate || formatDateKey(new Date()) }); }}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2d5016] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#4a7c2a] sm:w-auto">
          <span>+</span> Add Event
        </button>
      </div>

      {error && !showForm && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Calendar Grid */}
        <div className="lg:col-span-3 bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
          {/* Month nav */}
          <div className="flex items-center justify-between p-4 border-b border-gray-100">
            <button onClick={prevMonth} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h2 className="font-bold text-gray-800">{MONTHS[month]} {year}</h2>
            <button onClick={nextMonth} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 border-b border-gray-100">
            {DAYS.map(d => (
              <div key={d} className="text-center py-2 text-xs font-semibold text-gray-400">
                <span className="hidden sm:inline">{d}</span>
                <span className="sm:hidden">{d.slice(0, 1)}</span>
              </div>
            ))}
          </div>

          {/* Cells */}
          <div className="grid grid-cols-7">
            {cells.map((day, idx) => {
              if (!day) return <div key={idx} className="border-b border-r border-gray-50 h-16" />;
              const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const isToday = day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
              const isSelected = selectedDate === dateStr;
              const dayEvents = eventsOnDate(day);
              return (
                <div key={idx}
                  className={`border-b border-r border-gray-50 h-16 p-1 cursor-pointer transition-colors ${isSelected ? 'bg-green-50' : 'hover:bg-gray-50'}`}
                  onClick={() => setSelectedDate(isSelected ? null : dateStr)}>
                  <div className={`text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full mb-1 ${isToday ? 'bg-[#2d5016] text-white' : 'text-gray-600'}`}>
                    {day}
                  </div>
                  <div className="space-y-0.5 overflow-hidden">
                    {dayEvents.slice(0, 2).map((ev, i) => (
                      <div key={i} className={`text-xs px-1 rounded truncate border ${eventColors[ev.type]}`}>
                        {eventIcons[ev.type]} {ev.title}
                      </div>
                    ))}
                    {dayEvents.length > 2 && <div className="text-xs text-gray-400">+{dayEvents.length - 2}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sidebar: selected day events + upcoming */}
        <div className="lg:col-span-2 space-y-4">
          {/* Selected date events */}
          {selectedDate && (
            <div className="bg-white border border-green-200 rounded-2xl shadow-sm p-4">
              <h3 className="font-bold text-[#2d5016] text-sm mb-3">
                {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
              </h3>
              {selectedEvents.length === 0 ? (
                <p className="text-gray-400 text-xs">No events. Click "+ Add Event".</p>
              ) : (
                <div className="space-y-2">
                  {selectedEvents.map(ev => (
                    <div key={ev._id} className={`rounded-xl p-3 border ${eventColors[ev.type]}`}>
                      <div className="flex justify-between items-start">
                        <p className="font-semibold text-sm">{eventIcons[ev.type]} {ev.title}</p>
                        <button onClick={() => handleDelete(ev._id)} className="text-gray-400 hover:text-red-500 ml-2">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                      <p className="text-xs opacity-70 capitalize mt-0.5">{ev.type}</p>
                      {ev.notes && <p className="text-xs mt-1 opacity-70">📝 {ev.notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4">
            {/* Upcoming events */}
            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-4">
              <h3 className="font-bold text-gray-700 text-sm mb-3">Upcoming Activities</h3>
              {upcoming.length === 0 ? (
                <p className="text-gray-400 text-xs">No upcoming events.</p>
              ) : (
                <div className="space-y-2">
                  {upcoming.map(ev => (
                    <div key={ev._id} className="flex items-start gap-3">
                      <span className="text-lg mt-0.5">{eventIcons[ev.type]}</span>
                      <div>
                        <p className="text-sm font-semibold text-gray-700">{ev.title}</p>
                        <p className="text-xs text-gray-400">{new Date(`${getEventDateKey(ev.date)}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · <span className="capitalize">{ev.type}</span></p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Legend */}
            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-4">
              <h3 className="font-bold text-gray-700 text-sm mb-3">Legend</h3>
              <div className="space-y-1.5">
                {Object.entries(eventIcons).map(([type, icon]) => (
                  <div key={type} className="flex items-center gap-2">
                    <span className="text-sm">{icon}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full border capitalize ${eventColors[type]}`}>{type}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add Event Form Modal */}
      {showForm && (
        <div className="app-overlay z-50 flex items-center justify-center p-4">
          <div className="app-modal-panel w-full max-w-md p-6">
            <h2 className="text-lg font-bold text-[#2d5016] mb-4">Add Farming Activity</h2>
            {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm mb-4">{error}</div>}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Activity Title *</label>
                <input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}
                  className="w-full rounded-xl border border-[#cad8bb] px-3 py-2 text-sm shadow-sm focus:border-[#4a7c2a] focus:outline-none focus:ring-2 focus:ring-[#4a7c2a]/10"
                  placeholder="e.g. Irrigate Field A" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Date *</label>
                  <input required type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })}
                    className="w-full rounded-xl border border-[#cad8bb] px-3 py-2 text-sm shadow-sm focus:border-[#4a7c2a] focus:outline-none focus:ring-2 focus:ring-[#4a7c2a]/10" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Type *</label>
                  <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value as FarmEvent['type'] })}
                    className="w-full rounded-xl border border-[#cad8bb] bg-white px-3 py-2 text-sm shadow-sm focus:border-[#4a7c2a] focus:outline-none focus:ring-2 focus:ring-[#4a7c2a]/10">
                    {Object.keys(eventIcons).map(t => <option key={t} value={t}>{eventIcons[t]} {t}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Notes</label>
                <input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}
                  className="w-full rounded-xl border border-[#cad8bb] px-3 py-2 text-sm shadow-sm focus:border-[#4a7c2a] focus:outline-none focus:ring-2 focus:ring-[#4a7c2a]/10"
                  placeholder="Optional details" />
              </div>
              <div className="flex gap-3 justify-end">
                <button type="button" onClick={() => { setShowForm(false); setError(''); }}
                  className="px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={saving}
                  className="px-5 py-2 bg-[#2d5016] text-white rounded-lg text-sm font-medium hover:bg-[#4a7c2a] disabled:opacity-50">
                  {saving ? 'Saving...' : 'Add Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default FarmCalendar;

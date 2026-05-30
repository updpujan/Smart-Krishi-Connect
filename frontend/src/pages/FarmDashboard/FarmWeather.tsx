import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { WeatherRecord, Field } from '../../types';
import FarmFormModal from '../../components/Farm/FarmFormModal';
import { confirmDialog } from '@/lib/confirm-dialog';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';
import { formatCoordinateLocation } from '../../utils/locationNames';
import { getWeatherCondition } from '../../utils/weather';

type WeatherLogMode = 'auto' | 'manual';

const DEFAULT_LAT = 27.7172;
const DEFAULT_LON = 85.324;

const buildAutoWeatherUrl = (lat: number, lon: number) =>
  `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
  `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,cloud_cover` +
  `&timezone=auto&forecast_days=1`;

const formatDateInputValue = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const createEmptyForm = () => ({
  field: '',
  date: formatDateInputValue(new Date()),
  temperature: '',
  humidity: '',
  rainfall: '',
  windSpeed: '',
  weatherCode: '',
  notes: '',
});

interface AutoWeatherResponse {
  current?: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    precipitation: number;
    weather_code: number;
    wind_speed_10m: number;
    cloud_cover: number;
  };
}

const WeatherIcon = (weatherCode: number | null | undefined, temp: number, rain: number) => {
  if (weatherCode != null) return getWeatherCondition(weatherCode).icon;
  if (rain > 20) return '🌧';
  if (rain > 5) return '🌦';
  if (temp > 35) return '☀️';
  if (temp > 25) return '⛅';
  if (temp < 10) return '🌨';
  return '🌤';
};

const FarmWeather: React.FC = () => {
  const [records, setRecords] = useState<WeatherRecord[]>([]);
  const [fields, setFields] = useState<Field[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [mode, setMode] = useState<WeatherLogMode>('auto');
  const [form, setForm] = useState(createEmptyForm());
  const [saving, setSaving] = useState(false);
  const [autoLoading, setAutoLoading] = useState(false);
  const [autoError, setAutoError] = useState('');
  const [autoSource, setAutoSource] = useState('');

  useEffect(() => {
    void fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [weatherResult, fieldsResult] = await Promise.allSettled([
        api.get('/farm/weather'),
        api.get('/farm/fields'),
      ]);

      if (weatherResult.status === 'fulfilled' && weatherResult.value.data.success) {
        setRecords(weatherResult.value.data.data || []);
      } else {
        setRecords([]);
      }

      if (fieldsResult.status === 'fulfilled' && fieldsResult.value.data.success) {
        setFields(fieldsResult.value.data.data || []);
      } else {
        setFields([]);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  };

  const getFieldById = (fieldId: string) => fields.find(field => field._id === fieldId);

  const getBrowserCoordinates = () => new Promise<{ latitude: number; longitude: number } | null>((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => resolve({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      }),
      () => resolve(null),
      { timeout: 6000, maximumAge: 300000 }
    );
  });

  const populateAutoWeather = async (fieldId?: string) => {
    setAutoLoading(true);
    setAutoError('');
    setAutoSource('');
    setForm(prev => ({ ...prev, weatherCode: '' }));

    try {
      const selectedField = fieldId ? getFieldById(fieldId) : undefined;
      let latitude = selectedField?.location?.latitude;
      let longitude = selectedField?.location?.longitude;
      const savedLocationName = selectedField?.location?.name || selectedField?.location?.address;
      const usingSelectedFieldCoordinates = latitude != null && longitude != null;
      let sourceLabel = selectedField
        ? `Using saved coordinates for ${selectedField.name}${savedLocationName ? ` (${savedLocationName})` : ''}.`
        : 'Using current device location.';

      if (latitude == null || longitude == null) {
        const currentCoords = await getBrowserCoordinates();
        if (currentCoords) {
          latitude = currentCoords.latitude;
          longitude = currentCoords.longitude;
          sourceLabel = selectedField
            ? `${selectedField.name} has no saved coordinates, so current device location is being used.`
            : 'Using current device location until a field is selected.';
        } else {
          latitude = DEFAULT_LAT;
          longitude = DEFAULT_LON;
          sourceLabel = selectedField
            ? `${selectedField.name} has no saved coordinates, so Kathmandu fallback data is being used.`
            : 'Using Kathmandu fallback weather data until a field is selected.';
        }
      }

      const response = await fetch(buildAutoWeatherUrl(latitude, longitude));
      if (!response.ok) {
        throw new Error('Weather service unavailable');
      }

      const data = await response.json() as AutoWeatherResponse;
      if (!data.current) {
        throw new Error('No live weather data returned');
      }

      const current = data.current;

      setForm(prev => ({
        ...prev,
        field: fieldId ?? prev.field,
        date: current.time?.slice(0, 10) || formatDateInputValue(new Date()),
        temperature: String(current.temperature_2m ?? ''),
        humidity: String(current.relative_humidity_2m ?? ''),
        rainfall: String(current.precipitation ?? ''),
        windSpeed: current.wind_speed_10m != null ? String(current.wind_speed_10m) : '',
        weatherCode: current.weather_code != null ? String(current.weather_code) : '',
      }));
      setAutoSource(
        latitude != null && longitude != null
          ? `${sourceLabel} ${formatCoordinateLocation(
              latitude,
              longitude,
              usingSelectedFieldCoordinates ? savedLocationName : undefined
            )}`
          : sourceLabel
      );
    } catch (err: any) {
      setAutoError(err?.message || 'Could not load live weather data.');
      setAutoSource('');
    } finally {
      setAutoLoading(false);
    }
  };

  const openLogWeather = () => {
    setShowForm(true);
    setMode('auto');
    setForm(createEmptyForm());
    setAutoError('');
    setAutoSource('');
    void populateAutoWeather();
  };

  const handleModeChange = (nextMode: WeatherLogMode) => {
    setMode(nextMode);
    setAutoError('');
    setAutoSource('');

    if (nextMode === 'auto' && form.field) {
      void populateAutoWeather(form.field);
    } else if (nextMode === 'auto') {
      void populateAutoWeather();
    } else {
      setForm(prev => ({ ...prev, weatherCode: '' }));
    }
  };

  const handleFieldChange = (fieldId: string) => {
    setForm(prev => ({ ...prev, field: fieldId }));
    if (mode === 'auto') {
      void populateAutoWeather(fieldId || undefined);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/farm/weather', {
        ...form,
        temperature: Number(form.temperature),
        humidity: Number(form.humidity),
        rainfall: Number(form.rainfall),
        windSpeed: form.windSpeed === '' ? undefined : Number(form.windSpeed),
        weatherCode: form.weatherCode === '' ? undefined : Number(form.weatherCode),
      });
      setShowForm(false);
      setForm(createEmptyForm());
      setAutoError('');
      setAutoSource('');
      showSuccessToast('Weather record saved successfully.');
      await fetchData();
    } catch (err: any) {
      showErrorToast(err?.response?.data?.message || 'Failed to save weather record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!(await confirmDialog({
      title: 'Delete this weather record?',
      description: 'The weather log entry will be removed.',
      confirmLabel: 'Delete record',
      variant: 'destructive',
    }))) return;
    try {
      await api.delete(`/farm/weather/${id}`);
      showSuccessToast('Weather record deleted successfully.');
      await fetchData();
    } catch {}
  };

  const fieldName = (ref: string | Field | undefined) => {
    if (!ref) return '—';
    if (typeof ref === 'string') return fields.find(f => f._id === ref)?.name || ref;
    return (ref as Field).name;
  };

  const isAutoReady =
    mode === 'manual' ||
    (form.field !== '' &&
      form.temperature !== '' &&
      form.humidity !== '' &&
      form.rainfall !== '' &&
      !autoLoading &&
      !autoError);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#2d5016] flex items-center gap-2">🌤 Weather</h1>
          <p className="text-gray-500 text-sm mt-1">Log and monitor weather conditions on your farm.</p>
        </div>
        <button onClick={openLogWeather}
          className="flex items-center gap-2 bg-[#2d5016] text-white px-4 py-2 rounded-lg hover:bg-[#4a7c2a] transition-colors text-sm font-medium">
          <span>+</span> Log Weather
        </button>
      </div>

      <FarmFormModal
        open={showForm}
        onClose={() => {
          setShowForm(false);
          setAutoError('');
          setAutoSource('');
        }}
        title="Log Weather Record"
      >
        <div className="grid grid-cols-2 gap-3 mb-5">
            {[
              { value: 'auto', label: 'Current Automatic', sub: 'Fill from live weather data' },
              { value: 'manual', label: 'Manual', sub: 'Enter values yourself' },
            ].map(option => (
              <button
                key={option.value}
                type="button"
                onClick={() => handleModeChange(option.value as WeatherLogMode)}
                className={`text-left rounded-xl border px-4 py-3 transition-colors ${
                  mode === option.value
                    ? 'border-[#2d5016] bg-green-50'
                    : 'border-gray-200 hover:border-[#4a7c2a]'
                }`}
              >
                <p className="text-sm font-semibold text-gray-700">{option.label}</p>
                <p className="text-xs text-gray-500 mt-1">{option.sub}</p>
              </button>
            ))}
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Field{mode === 'auto' ? ' *' : ''}</label>
              <select
                value={form.field}
                onChange={e => handleFieldChange(e.target.value)}
                required={mode === 'auto'}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#4a7c2a]">
                <option value="">{mode === 'auto' ? '— Select Field —' : '— All / General —'}</option>
                {fields.map(f => <option key={f._id} value={f._id}>{f.name}</option>)}
              </select>
              {mode === 'auto' && (
                <p className="text-xs text-gray-500 mt-1">Select a field to auto-fill live weather data.</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Date *</label>
              <input
                required
                type="date"
                value={form.date}
                readOnly={mode === 'auto'}
                onChange={e => setForm({ ...form, date: e.target.value })}
                className={`w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a] ${mode === 'auto' ? 'bg-gray-50 text-gray-500' : ''}`}
              />
            </div>
            {mode === 'auto' && (
              <div className="sm:col-span-2 space-y-2">
                {autoLoading && (
                  <div className="bg-blue-50 border border-blue-200 text-blue-700 rounded-lg p-3 text-sm">
                    Fetching current weather for the selected field...
                  </div>
                )}
                {autoSource && !autoLoading && (
                  <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg p-3 text-sm">
                    {autoSource}
                  </div>
                )}
                {autoError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">
                    {autoError}
                  </div>
                )}
              </div>
            )}
            {[
              { key: 'temperature', label: 'Temperature (°C) *', required: true, step: '0.1' },
              { key: 'humidity', label: 'Humidity (%) *', required: true, step: '1' },
              { key: 'rainfall', label: 'Rainfall (mm) *', required: true, step: '0.1' },
              { key: 'windSpeed', label: 'Wind Speed (km/h)', required: false, step: '0.1' },
            ].map(({ key, label, required, step }) => (
              <div key={key}>
                <label className="block text-xs font-semibold text-gray-600 mb-1">{label}</label>
                <input
                  required={required}
                  type="number"
                  step={step}
                  value={(form as any)[key]}
                  readOnly={mode === 'auto'}
                  onChange={e => setForm({ ...form, [key]: e.target.value })}
                  className={`w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a] ${mode === 'auto' ? 'bg-gray-50 text-gray-500' : ''}`}
                  placeholder="0" />
              </div>
            ))}
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-600 mb-1">Notes</label>
              <input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]"
                placeholder="e.g. Heavy storm in the afternoon..." />
            </div>
            <div className="sm:col-span-2 flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setAutoError('');
                  setAutoSource('');
                }}
                className="px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
              <button type="submit" disabled={saving || !isAutoReady}
                className="px-5 py-2 bg-[#2d5016] text-white rounded-lg text-sm font-medium hover:bg-[#4a7c2a] disabled:opacity-50">
                {saving ? 'Saving...' : mode === 'auto' ? 'Save Auto Record' : 'Save Manual Record'}
              </button>
            </div>
          </form>
      </FarmFormModal>

      {/* Records List */}
      <div>
        <h2 className="text-[#2d5016] font-bold text-base mb-3">Weather History</h2>
        {loading ? (
          <div className="text-center py-12 text-3xl animate-bounce">🌤</div>
        ) : records.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
            <div className="text-4xl mb-3">🌤</div>
            <p className="text-gray-600 font-medium">No weather records yet.</p>
            <p className="text-gray-400 text-sm mt-1">Start logging weather conditions for your farm.</p>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-100">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Condition</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Field</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Temp</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Humidity</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Rainfall</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Wind</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Notes</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {records.map(record => (
                    <tr key={record._id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-2xl">{WeatherIcon(record.weatherCode, record.temperature, record.rainfall)}</td>
                      <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                        {new Date(record.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 whitespace-nowrap">{fieldName(record.field)}</td>
                      <td className="px-4 py-3 text-sm text-red-600 font-semibold whitespace-nowrap">{record.temperature}°C</td>
                      <td className="px-4 py-3 text-sm text-blue-600 font-semibold whitespace-nowrap">{record.humidity}%</td>
                      <td className="px-4 py-3 text-sm text-cyan-600 font-semibold whitespace-nowrap">{record.rainfall} mm</td>
                      <td className="px-4 py-3 text-sm text-gray-600 whitespace-nowrap">{record.windSpeed != null ? `${record.windSpeed} km/h` : '—'}</td>
                      <td className="px-4 py-3 text-sm text-gray-500 min-w-[180px]">{record.notes || '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => handleDelete(record._id)} className="text-gray-300 hover:text-red-500">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FarmWeather;

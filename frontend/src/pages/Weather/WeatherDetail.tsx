import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { formatCoordinateLocation, formatCoordinates, reverseGeocodeLocation } from '../../utils/locationNames';

// Default fallback: Kathmandu
const DEFAULT_LAT  = 27.7172;
const DEFAULT_LON  = 85.324;
const DEFAULT_NAME = 'Kathmandu, Nepal';

const buildApiUrl = (lat: number, lon: number) =>
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,cloud_cover,surface_pressure` +
    `&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,visibility` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,weather_code,sunrise,sunset,uv_index_max` +
    `&timezone=auto&forecast_days=7`;

// WMO weather interpretation codes
const WMO: Record<number, { label: string; icon: string }> = {
    0:  { label: 'Clear Sky',        icon: '☀️' },
    1:  { label: 'Mainly Clear',     icon: '🌤️' },
    2:  { label: 'Partly Cloudy',    icon: '⛅' },
    3:  { label: 'Overcast',         icon: '☁️' },
    45: { label: 'Foggy',            icon: '🌫️' },
    48: { label: 'Rime Fog',         icon: '🌫️' },
    51: { label: 'Light Drizzle',    icon: '🌦️' },
    53: { label: 'Drizzle',          icon: '🌦️' },
    55: { label: 'Dense Drizzle',    icon: '🌧️' },
    56: { label: 'Freezing Drizzle', icon: '🌧️' },
    57: { label: 'Freezing Drizzle', icon: '🌧️' },
    61: { label: 'Light Rain',       icon: '🌧️' },
    63: { label: 'Rain',             icon: '🌧️' },
    65: { label: 'Heavy Rain',       icon: '🌧️' },
    66: { label: 'Freezing Rain',    icon: '🌨️' },
    67: { label: 'Freezing Rain',    icon: '🌨️' },
    71: { label: 'Light Snow',       icon: '🌨️' },
    73: { label: 'Snow',             icon: '❄️' },
    75: { label: 'Heavy Snow',       icon: '❄️' },
    77: { label: 'Snow Grains',      icon: '🌨️' },
    80: { label: 'Light Showers',    icon: '🌦️' },
    81: { label: 'Rain Showers',     icon: '🌧️' },
    82: { label: 'Heavy Showers',    icon: '⛈️' },
    85: { label: 'Snow Showers',     icon: '🌨️' },
    86: { label: 'Snow Showers',     icon: '❄️' },
    95: { label: 'Thunderstorm',     icon: '⛈️' },
    96: { label: 'Thunderstorm',     icon: '⛈️' },
    99: { label: 'Thunderstorm',     icon: '⛈️' },
};

const getWmo = (code: number) => WMO[code] ?? { label: 'Unknown', icon: '🌡️' };

const formatTime = (isoStr: string) => {
    const d = new Date(isoStr);
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
};

const formatHour = (isoStr: string) => {
    const d = new Date(isoStr);
    const h = d.getHours();
    if (h === 0)  return '12 AM';
    if (h === 12) return '12 PM';
    return h < 12 ? `${h} AM` : `${h - 12} PM`;
};

const formatDayLabel = (dateStr: string, index: number) => {
    if (index === 0) return 'Today';
    if (index === 1) return 'Tomorrow';
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
};

const getUvLabel = (uv: number) => {
    if (uv <= 2)  return { label: 'Low',       color: 'text-green-600' };
    if (uv <= 5)  return { label: 'Moderate',  color: 'text-yellow-600' };
    if (uv <= 7)  return { label: 'High',      color: 'text-orange-500' };
    if (uv <= 10) return { label: 'Very High', color: 'text-red-600' };
    return             { label: 'Extreme',    color: 'text-purple-600' };
};

const getBgGradient = (code: number) => {
    if (code === 0 || code === 1) return 'from-sky-400 via-sky-500 to-blue-600';
    if (code === 2 || code === 3) return 'from-slate-400 via-slate-500 to-slate-600';
    if ([45, 48].includes(code))  return 'from-gray-400 via-gray-500 to-gray-600';
    if (code >= 51 && code <= 67) return 'from-blue-500 via-blue-600 to-indigo-700';
    if (code >= 71 && code <= 77) return 'from-sky-200 via-sky-300 to-blue-400';
    if (code >= 80 && code <= 82) return 'from-blue-500 via-blue-600 to-blue-800';
    if (code >= 95)               return 'from-gray-700 via-gray-800 to-gray-900';
    return 'from-sky-400 via-sky-500 to-blue-600';
};

// Try to parse "lat, lon" or "lat lon" from a string
const parseLatLon = (s: string): { lat: number; lon: number } | null => {
    const m = s.match(/^(-?\d+\.?\d*)[,\s]+(-?\d+\.?\d*)$/);
    if (!m) return null;
    const lat = parseFloat(m[1]);
    const lon = parseFloat(m[2]);
    if (isNaN(lat) || isNaN(lon)) return null;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
    return { lat, lon };
};

interface GeoResult {
    id: number;
    name: string;
    latitude: number;
    longitude: number;
    country: string;
    admin1?: string;
}

interface WeatherData {
    current: {
        time: string;
        temperature_2m: number;
        relative_humidity_2m: number;
        apparent_temperature: number;
        precipitation: number;
        weather_code: number;
        wind_speed_10m: number;
        wind_gusts_10m: number;
        cloud_cover: number;
        surface_pressure: number;
    };
    hourly: {
        time: string[];
        temperature_2m: number[];
        relative_humidity_2m: number[];
        precipitation_probability: number[];
        precipitation: number[];
        weather_code: number[];
        wind_speed_10m: number[];
        visibility: number[];
    };
    daily: {
        time: string[];
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        precipitation_sum: number[];
        precipitation_probability_max: number[];
        wind_speed_10m_max: number[];
        weather_code: number[];
        sunrise: string[];
        sunset: string[];
        uv_index_max: number[];
    };
}

const StatCard: React.FC<{ label: string; value: string; sub?: string; icon: string }> = ({ label, value, sub, icon }) => (
    <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 flex items-center gap-3">
        <div className="text-2xl">{icon}</div>
        <div>
            <p className="text-white/70 text-xs font-medium uppercase tracking-wider">{label}</p>
            <p className="text-white font-bold text-lg leading-tight">{value}</p>
            {sub && <p className="text-white/60 text-xs">{sub}</p>}
        </div>
    </div>
);

const WeatherDetail: React.FC = () => {
    const [data, setData]           = useState<WeatherData | null>(null);
    const [loading, setLoading]     = useState(true);
    const [error, setError]         = useState('');
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

    // Location state
    const [lat, setLat]                   = useState(DEFAULT_LAT);
    const [lon, setLon]                   = useState(DEFAULT_LON);
    const [locationName, setLocationName] = useState(DEFAULT_NAME);
    const [locating, setLocating]         = useState(true); // waiting for geolocation

    // Search state
    const [searchQuery, setSearchQuery]       = useState('');
    const [searchResults, setSearchResults]   = useState<GeoResult[]>([]);
    const [searchLoading, setSearchLoading]   = useState(false);
    const [showResults, setShowResults]       = useState(false);
    const searchRef = useRef<HTMLDivElement>(null);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Fetch weather for given coordinates
    const fetchWeather = async (latitude: number, longitude: number) => {
        try {
            setLoading(true);
            setError('');
            const res = await fetch(buildApiUrl(latitude, longitude));
            if (!res.ok) throw new Error(`API error: ${res.status}`);
            const json = await res.json();
            setData(json);
            setLastUpdated(new Date());
        } catch (err: any) {
            setError(err.message || 'Failed to load weather data');
        } finally {
            setLoading(false);
        }
    };

    const resolveLocationName = async (latitude: number, longitude: number) => {
        setLocationName(formatCoordinateLocation(latitude, longitude));
        const place = await reverseGeocodeLocation(latitude, longitude);
        if (place?.name) {
            setLocationName(formatCoordinateLocation(latitude, longitude, place.name));
        }
    };

    // On mount: request geolocation, then fetch weather
    useEffect(() => {
        if (!navigator.geolocation) {
            setLocating(false);
            fetchWeather(DEFAULT_LAT, DEFAULT_LON);
            return;
        }

        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const userLat = pos.coords.latitude;
                const userLon = pos.coords.longitude;
                setLat(userLat);
                setLon(userLon);
                void resolveLocationName(userLat, userLon);
                setLocating(false);
                fetchWeather(userLat, userLon);
            },
            () => {
                // Permission denied or error — fall back to Kathmandu
                setLocating(false);
                setLocationName(DEFAULT_NAME);
                fetchWeather(DEFAULT_LAT, DEFAULT_LON);
            },
            { timeout: 8000, maximumAge: 300000 }
        );
    }, []);

    // Auto-refresh every 15 minutes when lat/lon is set
    useEffect(() => {
        const interval = setInterval(() => fetchWeather(lat, lon), 15 * 60 * 1000);
        return () => clearInterval(interval);
    }, [lat, lon]);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
                setShowResults(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    // Geocoding search
    const runSearch = async (q: string) => {
        if (!q.trim()) { setSearchResults([]); setShowResults(false); return; }

        // Check if it's a lat/lon input
        const coords = parseLatLon(q);
        if (coords) {
            const place = await reverseGeocodeLocation(coords.lat, coords.lon);
            setSearchResults([{
                id: -1,
                name: formatCoordinateLocation(coords.lat, coords.lon, place?.name),
                latitude: coords.lat,
                longitude: coords.lon,
                country: '',
                admin1: 'Custom coordinates',
            }]);
            setShowResults(true);
            return;
        }

        setSearchLoading(true);
        try {
            const res = await fetch(
                `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`
            );
            const json = await res.json();
            setSearchResults(json.results ?? []);
            setShowResults(true);
        } catch {
            setSearchResults([]);
        } finally {
            setSearchLoading(false);
        }
    };

    const handleSearchInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        setSearchQuery(val);
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => runSearch(val), 400);
    };

    const handleSelectLocation = (result: GeoResult) => {
        const name = result.country
            ? `${result.name}${result.admin1 ? `, ${result.admin1}` : ''}, ${result.country}`
            : result.admin1 ?? result.name;
        setLat(result.latitude);
        setLon(result.longitude);
        setLocationName(name);
        if (result.id === -1) {
            void resolveLocationName(result.latitude, result.longitude);
        }
        setSearchQuery('');
        setShowResults(false);
        fetchWeather(result.latitude, result.longitude);
    };

    const handleUseMyLocation = () => {
        if (!navigator.geolocation) return;
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const userLat = pos.coords.latitude;
                const userLon = pos.coords.longitude;
                setLat(userLat);
                setLon(userLon);
                void resolveLocationName(userLat, userLon);
                setLocating(false);
                fetchWeather(userLat, userLon);
            },
            () => setLocating(false),
            { timeout: 8000 }
        );
    };

    // Find current hour index in hourly data
    const currentHourIndex = (() => {
        if (!data) return 0;
        const now = new Date();
        return data.hourly.time.findIndex((t) => {
            const d = new Date(t);
            return d.getFullYear() === now.getFullYear() &&
                   d.getMonth()    === now.getMonth()    &&
                   d.getDate()     === now.getDate()     &&
                   d.getHours()    === now.getHours();
        });
    })();

    const next24Hours = data
        ? data.hourly.time
              .slice(currentHourIndex >= 0 ? currentHourIndex : 0, (currentHourIndex >= 0 ? currentHourIndex : 0) + 24)
              .map((t, i) => {
                  const idx = (currentHourIndex >= 0 ? currentHourIndex : 0) + i;
                  return {
                      time:        t,
                      temperature: data.hourly.temperature_2m[idx],
                      humidity:    data.hourly.relative_humidity_2m[idx],
                      precipProb:  data.hourly.precipitation_probability[idx],
                      precip:      data.hourly.precipitation[idx],
                      code:        data.hourly.weather_code[idx],
                      wind:        data.hourly.wind_speed_10m[idx],
                      visibility:  data.hourly.visibility[idx],
                  };
              })
        : [];

    if (locating) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center">
                <div className="text-center text-white">
                    <div className="text-6xl mb-4 animate-pulse">📍</div>
                    <p className="text-xl font-medium">Detecting your location…</p>
                    <p className="text-white/70 text-sm mt-2">Please allow location access when prompted</p>
                </div>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center">
                <div className="text-center text-white">
                    <div className="text-6xl mb-4 animate-pulse">🌤️</div>
                    <p className="text-xl font-medium">Loading weather data…</p>
                    <p className="text-white/70 text-sm mt-2">Fetching live data for {locationName}</p>
                </div>
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
                <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full text-center">
                    <div className="text-5xl mb-4">⚠️</div>
                    <h2 className="text-xl font-bold text-gray-800 mb-2">Could not load weather</h2>
                    <p className="text-gray-500 mb-6 text-sm">{error || 'An unknown error occurred.'}</p>
                    <button
                        onClick={() => fetchWeather(lat, lon)}
                        className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                    >
                        Try Again
                    </button>
                    <div className="mt-4">
                        <Link to="/" className="text-blue-600 hover:underline text-sm">← Back to Home</Link>
                    </div>
                </div>
            </div>
        );
    }

    const cur   = data.current;
    const cond  = getWmo(cur.weather_code);
    const bg    = getBgGradient(cur.weather_code);
    const today = data.daily;
    const uv    = getUvLabel(today.uv_index_max[0] ?? 0);

    return (
        <div className="min-h-screen bg-gray-100">
            {/* ── Hero / Current Weather ─────────────────────────────────── */}
            <div className={`bg-gradient-to-br ${bg} text-white`}>
                <div className="max-w-6xl mx-auto px-4 pt-6 pb-10">

                    {/* Top bar: back + search + refresh */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-8">
                        <Link to="/" className="text-white/80 hover:text-white text-sm flex items-center gap-1 transition-colors shrink-0">
                            ← Back to Home
                        </Link>

                        {/* Location search bar */}
                        <div ref={searchRef} className="relative w-full sm:w-96">
                            <div className="flex items-center bg-white/15 hover:bg-white/20 border border-white/30 rounded-xl overflow-hidden transition-colors">
                                <span className="pl-3 text-white/60 text-sm">🔍</span>
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={handleSearchInput}
                                    onFocus={() => searchResults.length > 0 && setShowResults(true)}
                                    placeholder="Search city or enter lat, lon…"
                                    className="flex-1 bg-transparent text-white placeholder-white/50 text-sm px-3 py-2.5 outline-none"
                                />
                                {searchLoading && (
                                    <span className="pr-3 text-white/60 text-xs animate-pulse">…</span>
                                )}
                                <button
                                    onClick={handleUseMyLocation}
                                    title="Use my current location"
                                    disabled={locating}
                                    className="px-3 py-2.5 text-white/70 hover:text-white transition-colors border-l border-white/20 text-sm shrink-0"
                                >
                                    📍
                                </button>
                            </div>

                            {/* Dropdown results */}
                            {showResults && searchResults.length > 0 && (
                                <div className="app-popover-panel absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden">
                                    {searchResults.map((r) => (
                                        <button
                                            key={r.id}
                                            onClick={() => handleSelectLocation(r)}
                                            className="w-full border-b border-[#edf3e3] px-4 py-3 text-left transition-colors hover:bg-[#f6f9ef] last:border-none"
                                        >
                                            <p className="text-sm font-semibold text-gray-800">{r.name}</p>
                                            <p className="text-xs text-gray-400">
                                                {[r.admin1, r.country].filter(Boolean).join(', ')}
                                                {' · '}{formatCoordinates(r.latitude, r.longitude)}
                                            </p>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                            {lastUpdated && (
                                <span className="text-white/60 text-xs">
                                    Updated {lastUpdated.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                                </span>
                            )}
                            <button
                                onClick={() => fetchWeather(lat, lon)}
                                disabled={loading}
                                className="text-white/80 hover:text-white text-xs border border-white/30 px-3 py-1 rounded-full hover:bg-white/10 transition-colors"
                            >
                                ↻ Refresh
                            </button>
                        </div>
                    </div>

                    {/* Main current weather */}
                    <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
                        {/* Location + condition */}
                        <div className="flex items-center gap-6">
                            <div className="text-8xl drop-shadow-lg">{cond.icon}</div>
                            <div>
                                <p className="text-white/70 text-sm font-medium uppercase tracking-widest mb-1">📍 {locationName}</p>
                                <h1 className="text-4xl font-bold mb-1">{cond.label}</h1>
                                <p className="text-white/80 text-sm">
                                    {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                                </p>
                                <p className="text-white/60 text-xs mt-1">
                                    Cloud cover {cur.cloud_cover}% · {formatCoordinates(lat, lon, 3)}
                                </p>
                            </div>
                        </div>

                        {/* Big temperature */}
                        <div className="text-center">
                            <div className="text-8xl font-thin tabular-nums leading-none">
                                {Math.round(cur.temperature_2m)}°
                            </div>
                            <p className="text-white/70 text-base mt-2">
                                Feels like {Math.round(cur.apparent_temperature)}°C
                            </p>
                            <p className="text-white/50 text-sm mt-1">
                                {Math.round(today.temperature_2m_min[0])}° / {Math.round(today.temperature_2m_max[0])}° today
                            </p>
                        </div>
                    </div>

                    {/* Stats grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-10">
                        <StatCard label="Humidity"      value={`${cur.relative_humidity_2m}%`}              icon="💧" />
                        <StatCard label="Wind"          value={`${Math.round(cur.wind_speed_10m)} km/h`}    sub={`Gusts ${Math.round(cur.wind_gusts_10m)} km/h`} icon="🌬️" />
                        <StatCard label="Pressure"      value={`${Math.round(cur.surface_pressure)} hPa`}   icon="🌡️" />
                        <StatCard label="Precipitation" value={`${cur.precipitation} mm`}                  sub="last hour" icon="🌧️" />
                        <StatCard label="UV Index"      value={`${(today.uv_index_max[0] ?? 0).toFixed(1)}`} sub={uv.label} icon="☀️" />
                        <StatCard label="Sunrise / Set" value={formatTime(today.sunrise[0])}               sub={`Set ${formatTime(today.sunset[0])}`} icon="🌅" />
                    </div>
                </div>
            </div>

            <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">

                {/* ── Hourly 24-hour forecast ──────────────────────────── */}
                <section className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="px-6 py-4 border-b border-gray-100">
                        <h2 className="text-lg font-bold text-gray-800">24-Hour Forecast</h2>
                        <p className="text-sm text-gray-500 mt-0.5">Hour-by-hour outlook for today and tomorrow</p>
                    </div>
                    <div className="overflow-x-auto">
                        <div className="flex gap-2 p-4 min-w-max">
                            {next24Hours.map((hour, i) => {
                                const wmo   = getWmo(hour.code ?? 0);
                                const isNow = i === 0;
                                return (
                                    <div
                                        key={i}
                                        className={`flex flex-col items-center gap-1.5 px-3 py-4 rounded-xl min-w-[80px] transition-colors
                                            ${isNow ? 'bg-blue-600 text-white' : 'bg-gray-50 hover:bg-gray-100 text-gray-800'}`}
                                    >
                                        <p className={`text-xs font-semibold ${isNow ? 'text-white' : 'text-gray-500'}`}>
                                            {isNow ? 'Now' : formatHour(hour.time)}
                                        </p>
                                        <div className="text-2xl">{wmo.icon}</div>
                                        <p className="text-base font-bold">{Math.round(hour.temperature ?? 0)}°</p>
                                        {(hour.precipProb ?? 0) > 0 && (
                                            <p className={`text-xs font-medium ${isNow ? 'text-blue-200' : 'text-blue-500'}`}>
                                                {hour.precipProb}%
                                            </p>
                                        )}
                                        <p className={`text-xs ${isNow ? 'text-white/70' : 'text-gray-400'}`}>
                                            {Math.round(hour.wind ?? 0)} km/h
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                    <div className="px-4 pb-3 flex items-center gap-4 text-xs text-gray-400">
                        <span>Wind (km/h)</span>
                        <span className="text-blue-500">% = rain probability</span>
                    </div>
                </section>

                {/* ── 7-Day Forecast ───────────────────────────────────── */}
                <section className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="px-6 py-4 border-b border-gray-100">
                        <h2 className="text-lg font-bold text-gray-800">7-Day Forecast</h2>
                        <p className="text-sm text-gray-500 mt-0.5">Daily outlook for the week ahead</p>
                    </div>
                    <div className="divide-y divide-gray-50">
                        {data.daily.time.map((dateStr, i) => {
                            const wmo        = getWmo(data.daily.weather_code[i]);
                            const tMax       = Math.round(data.daily.temperature_2m_max[i]);
                            const tMin       = Math.round(data.daily.temperature_2m_min[i]);
                            const precip     = data.daily.precipitation_sum[i];
                            const precipProb = data.daily.precipitation_probability_max[i];
                            const wind       = Math.round(data.daily.wind_speed_10m_max[i]);
                            const uvi        = data.daily.uv_index_max[i];
                            const uvInfo     = getUvLabel(uvi);

                            const weekMax = Math.max(...data.daily.temperature_2m_max);
                            const weekMin = Math.min(...data.daily.temperature_2m_min);
                            const range   = weekMax - weekMin || 1;
                            const barLeft  = ((tMin - weekMin) / range) * 100;
                            const barWidth = ((tMax - tMin) / range) * 100;

                            return (
                                <div key={i} className="flex items-center gap-4 px-6 py-4 hover:bg-gray-50 transition-colors">
                                    <div className="w-24 shrink-0">
                                        <p className="font-semibold text-gray-800 text-sm">{formatDayLabel(dateStr, i)}</p>
                                        <p className="text-xs text-gray-400">{new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
                                    </div>
                                    <div className="flex items-center gap-2 w-36 shrink-0">
                                        <span className="text-2xl">{wmo.icon}</span>
                                        <span className="text-sm text-gray-600 leading-tight">{wmo.label}</span>
                                    </div>
                                    <div className="flex-1 flex items-center gap-3 min-w-0">
                                        <span className="text-sm text-blue-600 font-medium w-8 text-right shrink-0">{tMin}°</span>
                                        <div className="flex-1 h-2 bg-gray-100 rounded-full relative overflow-hidden">
                                            <div
                                                className="absolute top-0 h-full rounded-full bg-gradient-to-r from-blue-400 to-orange-400"
                                                style={{ left: `${barLeft}%`, width: `${barWidth}%` }}
                                            />
                                        </div>
                                        <span className="text-sm text-orange-500 font-medium w-8 shrink-0">{tMax}°</span>
                                    </div>
                                    <div className="hidden sm:flex items-center gap-5 shrink-0 text-xs text-gray-500">
                                        {precipProb > 0 ? (
                                            <div className="flex items-center gap-1 text-blue-500">
                                                <span>💧</span>
                                                <span className="font-medium">{precipProb}%</span>
                                                {precip > 0 && <span className="text-gray-400">({precip.toFixed(1)} mm)</span>}
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-1 text-gray-300">
                                                <span>💧</span><span>0%</span>
                                            </div>
                                        )}
                                        <div className="flex items-center gap-1">
                                            <span>🌬️</span><span>{wind} km/h</span>
                                        </div>
                                        <div className={`flex items-center gap-1 ${uvInfo.color}`}>
                                            <span>☀️</span><span>UV {uvi?.toFixed(1)}</span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>

                {/* ── Sunrise / Sunset + Details ───────────────────────── */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                        <h2 className="text-lg font-bold text-gray-800 mb-4">Sun Schedule — Today</h2>
                        <div className="flex items-center justify-between mb-4">
                            <div className="text-center">
                                <p className="text-3xl mb-1">🌅</p>
                                <p className="text-xs text-gray-500 uppercase font-medium">Sunrise</p>
                                <p className="text-xl font-bold text-orange-500">{formatTime(today.sunrise[0])}</p>
                            </div>
                            <div className="flex-1 mx-6">
                                <svg viewBox="0 0 200 100" className="w-full h-16">
                                    <path d="M10,90 Q100,10 190,90" fill="none" stroke="#fed7aa" strokeWidth="2" strokeDasharray="4 4" />
                                    {(() => {
                                        const now  = new Date();
                                        const rise = new Date(today.sunrise[0]);
                                        const set  = new Date(today.sunset[0]);
                                        const total   = set.getTime() - rise.getTime();
                                        const elapsed = Math.max(0, Math.min(total, now.getTime() - rise.getTime()));
                                        const pct = total > 0 ? elapsed / total : 0;
                                        const x = 10 + pct * 180;
                                        const y = 90 - 80 * 4 * pct * (1 - pct);
                                        return pct > 0 && pct < 1 ? (
                                            <text x={x - 6} y={y} fontSize="16" textAnchor="middle">☀️</text>
                                        ) : null;
                                    })()}
                                </svg>
                            </div>
                            <div className="text-center">
                                <p className="text-3xl mb-1">🌇</p>
                                <p className="text-xs text-gray-500 uppercase font-medium">Sunset</p>
                                <p className="text-xl font-bold text-orange-700">{formatTime(today.sunset[0])}</p>
                            </div>
                        </div>
                        <p className="text-xs text-center text-gray-400">
                            Daylight: {(() => {
                                const rise = new Date(today.sunrise[0]);
                                const set  = new Date(today.sunset[0]);
                                const hrs  = Math.floor((set.getTime() - rise.getTime()) / 3600000);
                                const mins = Math.floor(((set.getTime() - rise.getTime()) % 3600000) / 60000);
                                return `${hrs}h ${mins}m`;
                            })()}
                        </p>
                    </section>

                    <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                        <h2 className="text-lg font-bold text-gray-800 mb-4">Today's Details</h2>
                        <div className="grid grid-cols-2 gap-4">
                            {[
                                { label: 'Cloud Cover',  value: `${cur.cloud_cover}%`,                          icon: '☁️' },
                                { label: 'Humidity',     value: `${cur.relative_humidity_2m}%`,                 icon: '💧' },
                                { label: 'Pressure',     value: `${Math.round(cur.surface_pressure)} hPa`,     icon: '🌡️' },
                                { label: 'Wind Gusts',   value: `${Math.round(cur.wind_gusts_10m)} km/h`,      icon: '💨' },
                                { label: 'Daily Rain',   value: `${(data.daily.precipitation_sum[0] ?? 0).toFixed(1)} mm`, icon: '🌧️' },
                                { label: 'UV Index',     value: `${(today.uv_index_max[0] ?? 0).toFixed(1)} — ${getUvLabel(today.uv_index_max[0] ?? 0).label}`, icon: '🔆' },
                            ].map(({ label, value, icon }) => (
                                <div key={label} className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                                    <span className="text-lg">{icon}</span>
                                    <div>
                                        <p className="text-xs text-gray-500">{label}</p>
                                        <p className="font-semibold text-gray-800 text-sm">{value}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>

                {/* ── Data source footer ───────────────────────────────── */}
                <div className="text-center text-xs text-gray-400 pb-4">
                    Weather data by{' '}
                    <a href="https://open-meteo.com" target="_blank" rel="noreferrer" className="text-blue-500 hover:underline">
                        Open-Meteo
                    </a>
                    {' '}· {formatCoordinates(lat, lon, 4)} · Auto-refreshes every 15 min
                    {lastUpdated && ` · Last updated ${lastUpdated.toLocaleTimeString()}`}
                </div>
            </div>
        </div>
    );
};

export default WeatherDetail;

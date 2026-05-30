import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { formatCoordinateLocation, reverseGeocodeLocation } from '../utils/locationNames';

const buildWeatherUrl = (lat: number, lon: number) =>
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,cloud_cover` +
    `&daily=temperature_2m_max,temperature_2m_min,weather_code` +
    `&timezone=auto&forecast_days=3`;

const WMO: Record<number, { label: string; icon: string }> = {
    0:  { label: 'Clear Sky',     icon: '☀️' },
    1:  { label: 'Mainly Clear',  icon: '🌤️' },
    2:  { label: 'Partly Cloudy', icon: '⛅' },
    3:  { label: 'Overcast',      icon: '☁️' },
    45: { label: 'Foggy',         icon: '🌫️' },
    48: { label: 'Rime Fog',      icon: '🌫️' },
    51: { label: 'Light Drizzle', icon: '🌦️' },
    53: { label: 'Drizzle',       icon: '🌦️' },
    55: { label: 'Dense Drizzle', icon: '🌧️' },
    61: { label: 'Light Rain',    icon: '🌧️' },
    63: { label: 'Rain',          icon: '🌧️' },
    65: { label: 'Heavy Rain',    icon: '🌧️' },
    71: { label: 'Light Snow',    icon: '🌨️' },
    73: { label: 'Snow',          icon: '❄️' },
    75: { label: 'Heavy Snow',    icon: '❄️' },
    80: { label: 'Showers',       icon: '🌦️' },
    81: { label: 'Rain Showers',  icon: '🌧️' },
    82: { label: 'Heavy Showers', icon: '⛈️' },
    95: { label: 'Thunderstorm',  icon: '⛈️' },
    96: { label: 'Thunderstorm',  icon: '⛈️' },
    99: { label: 'Thunderstorm',  icon: '⛈️' },
};

const getWmo = (code: number) => WMO[code] ?? { label: 'Unknown', icon: '🌡️' };

const formatShortDay = (dateStr: string, index: number) => {
    if (index === 0) return 'Today';
    if (index === 1) return 'Tomorrow';
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-US', { weekday: 'short' });
};

const platformPillars = [
    {
        title: 'Weather, grounded in daily farm decisions',
        description: 'Check live conditions, compare the next few days, and make planting, irrigation, and harvest choices with better timing.',
        accent: 'from-[#e8f3d7] to-[#f6f8ea]',
    },
    {
        title: 'Trade and services in one place',
        description: 'Browse the marketplace, connect with service providers, and discover practical agricultural opportunities without jumping between tools.',
        accent: 'from-[#eef5e2] to-[#ffffff]',
    },
    {
        title: 'Human guidance when you need it',
        description: 'Reach experts, join conversations, and get help from people who understand local agricultural challenges and day-to-day realities.',
        accent: 'from-[#f6f1df] to-[#ffffff]',
    },
];

const audienceGroups = [
    {
        label: 'For Farmers',
        description: 'Track weather, buy inputs, ask questions, and stay closer to reliable support for everyday field decisions.',
        links: [
            { label: 'Explore Marketplace', href: 'marketplace' },
            { label: 'Visit Community', href: '/community/all' },
        ],
    },
    {
        label: 'For Organizations',
        description: 'Reach agricultural buyers, manage listings, publish opportunities, and stay connected with the wider farming network.',
        links: [
            { label: 'View Job Portal', href: '/jobs' },
            { label: 'See Marketplace', href: 'marketplace' },
        ],
    },
    {
        label: 'For Experts',
        description: 'Offer consultation, build trust through guidance, and support farmers with accessible, organized communication.',
        links: [
            { label: 'Consultation Area', href: 'consultant' },
            { label: 'Community Forum', href: '/community/all' },
        ],
    },
];

const trustPoints = [
    'Built to connect farmers, organizations, buyers, and experts',
    'Combines weather, marketplace, consultation, jobs, and community',
    'Keeps the experience simple enough for everyday use',
];

const Home: React.FC = () => {
    const { isAuthenticated, user } = useAuth();
    const [weather, setWeather] = useState<any>(null);
    const [weatherLoading, setWeatherLoading] = useState(true);
    const [locationName, setLocationName] = useState('Detecting location…');

    const isAdmin  = user?.role === 'admin';
    const isExpert = !isAdmin && !!user?.roles?.includes('expert');
    const isVendor = !isAdmin && !isExpert && !!(user?.roles?.includes('farmer') || user?.roles?.includes('organization'));
    const isBuyer  = isAuthenticated && !isAdmin && !isExpert && !isVendor;

    // Returns the correct path based on user role
    const marketplaceLink = isAdmin ? '/admin/products' : isVendor ? '/vendor/market' : isBuyer ? '/buyer/marketplace' : '/marketplace';
    const consultantLink  = isExpert ? '/expert/dashboard' : '/consultant';

    useEffect(() => {
        const fetchWithCoords = (lat: number, lon: number) => {
            fetch(buildWeatherUrl(lat, lon))
                .then((r) => r.json())
                .then((data) => setWeather(data))
                .catch(() => {})
                .finally(() => setWeatherLoading(false));
        };

        const setResolvedLocationName = async (lat: number, lon: number) => {
            setLocationName(formatCoordinateLocation(lat, lon));
            const place = await reverseGeocodeLocation(lat, lon);
            if (place?.name) {
                setLocationName(formatCoordinateLocation(lat, lon, place.name));
            }
        };

        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    const { latitude, longitude } = pos.coords;
                    void setResolvedLocationName(latitude, longitude);
                    fetchWithCoords(latitude, longitude);
                },
                () => {
                    setLocationName('Kathmandu, Nepal');
                    fetchWithCoords(27.7172, 85.324);
                },
                { timeout: 6000, maximumAge: 300000 }
            );
        } else {
            setLocationName('Kathmandu, Nepal');
            fetchWithCoords(27.7172, 85.324);
        }
    }, []);

    const cur   = weather?.current;
    const daily = weather?.daily;
    const cond  = cur ? getWmo(cur.weather_code) : null;

    return (
        <div className="min-h-[calc(100vh-64px)] bg-gray-50">

            {/* ── Hero section — welcome text + live weather widget ── */}
            <section className="bg-gradient-to-br from-[#1e3a0f] via-[#2d5016] to-[#3d6b1f] text-white">
                <div className="max-w-7xl mx-auto px-6 py-14 flex flex-col lg:flex-row items-center gap-12">

                    {/* Left: Welcome */}
                    <div className="flex-1 text-center lg:text-left">
                        <span className="inline-block bg-white/10 text-white/80 text-xs font-semibold uppercase tracking-widest px-3 py-1 rounded-full mb-4">
                            Smart Agriculture Platform
                        </span>
                        <h1 className="text-4xl md:text-5xl font-bold leading-tight mb-4">
                            Welcome to<br />
                            <span className="text-[#a8d878]">SmartAgriConnect</span>
                        </h1>
                        <p className="text-white/75 text-lg leading-relaxed mb-8 max-w-xl mx-auto lg:mx-0">
                            Connecting farmers, organizations, and experts for a better agricultural future — with real-time weather, marketplace, expert consultations, and more.
                        </p>
                        {!isAuthenticated && (
                            <div className="flex gap-3 justify-center lg:justify-start flex-wrap">
                                <Link
                                    to="/register"
                                    className="bg-[#a8d878] text-[#1e3a0f] px-7 py-3 rounded-lg no-underline font-semibold text-sm transition-all hover:bg-[#bde890] hover:shadow-lg"
                                >
                                    Get Started Free
                                </Link>
                                <Link
                                    to="/login"
                                    className="bg-white/10 border border-white/30 text-white px-7 py-3 rounded-lg no-underline font-semibold text-sm transition-all hover:bg-white/20"
                                >
                                    Sign In
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Right: Weather Widget */}
                    <div className="w-full lg:w-80 shrink-0">
                        <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl overflow-hidden shadow-xl">
                            {/* Widget header */}
                            <div className="px-5 py-3 bg-white/10 flex items-center justify-between border-b border-white/10">
                                <div className="flex items-center gap-2">
                                    <span className="text-sm">📍</span>
                                    <span className="text-white/90 text-sm font-semibold">{locationName}</span>
                                </div>
                                <span className="text-white/50 text-xs">
                                    {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                </span>
                            </div>

                            <div className="p-5">
                                {weatherLoading ? (
                                    <div className="flex flex-col items-center justify-center py-6 gap-2">
                                        <div className="text-4xl animate-pulse">🌤️</div>
                                        <p className="text-white/60 text-sm">Loading live data…</p>
                                    </div>
                                ) : !cur ? (
                                    <div className="flex flex-col items-center justify-center py-6 gap-2">
                                        <p className="text-white/60 text-sm text-center">Weather unavailable</p>
                                        <p className="text-white/40 text-xs">Check your connection</p>
                                    </div>
                                ) : (
                                    <>
                                        {/* Main temp display */}
                                        <div className="flex items-center justify-between mb-4">
                                            <div>
                                                <div className="text-5xl font-thin text-white tabular-nums">
                                                    {Math.round(cur.temperature_2m)}°
                                                </div>
                                                <p className="text-white/70 text-sm mt-1">{cond?.label}</p>
                                                <p className="text-white/50 text-xs">
                                                    Feels like {Math.round(cur.apparent_temperature)}°C
                                                </p>
                                            </div>
                                            <div className="text-6xl">{cond?.icon}</div>
                                        </div>

                                        {/* Mini stats row */}
                                        <div className="grid grid-cols-3 gap-2 mb-4">
                                            {[
                                                { icon: '💧', label: 'Humidity', value: `${cur.relative_humidity_2m}%` },
                                                { icon: '🌬️', label: 'Wind',     value: `${Math.round(cur.wind_speed_10m)} km/h` },
                                                { icon: '☁️', label: 'Cloud',    value: `${cur.cloud_cover}%` },
                                            ].map(({ icon, label, value }) => (
                                                <div key={label} className="bg-white/10 rounded-xl p-2 text-center">
                                                    <div className="text-base mb-0.5">{icon}</div>
                                                    <div className="text-white font-semibold text-sm">{value}</div>
                                                    <div className="text-white/50 text-xs">{label}</div>
                                                </div>
                                            ))}
                                        </div>

                                        {/* 3-day mini forecast */}
                                        {daily && (
                                            <div className="grid grid-cols-3 gap-1.5 mb-4">
                                                {daily.time.slice(0, 3).map((d: string, i: number) => {
                                                    const w = getWmo(daily.weather_code[i]);
                                                    return (
                                                        <div key={i} className="bg-white/10 rounded-xl p-2 text-center">
                                                            <p className="text-white/60 text-xs mb-1">{formatShortDay(d, i)}</p>
                                                            <div className="text-xl mb-1">{w.icon}</div>
                                                            <p className="text-white text-xs font-semibold">
                                                                {Math.round(daily.temperature_2m_max[i])}°{' '}
                                                                <span className="text-white/50">{Math.round(daily.temperature_2m_min[i])}°</span>
                                                            </p>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}

                                        <Link
                                            to="/weather"
                                            className="block w-full text-center bg-white/20 hover:bg-white/30 text-white text-sm font-semibold py-2.5 rounded-xl transition-colors no-underline border border-white/20"
                                        >
                                            View Full Forecast →
                                        </Link>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="py-20 px-6 bg-[#f5f1e6]">
                <div className="max-w-7xl mx-auto grid gap-10 lg:grid-cols-[1.15fr_0.85fr] items-start">
                    <div>
                        <span className="inline-block text-xs font-semibold uppercase tracking-[0.28em] text-[#5f7b33] mb-4">
                            About The Platform
                        </span>
                        <h2 className="text-3xl md:text-4xl font-bold text-[#233116] leading-tight mb-5">
                            One practical place for agriculture, instead of five separate tools.
                        </h2>
                        <p className="text-[#4e5d3e] text-lg leading-relaxed mb-4 max-w-2xl">
                            SmartAgriConnect is designed to make agricultural work feel more connected. It brings together weather awareness, buying and selling, expert support, job opportunities, and community discussion in a single platform.
                        </p>
                        <p className="text-[#667458] leading-relaxed max-w-2xl">
                            The goal is simple: help people in agriculture make better decisions faster, whether they are managing a field, running an organization, offering expert advice, or looking for trusted information.
                        </p>
                    </div>

                    <div className="bg-white/80 border border-[#d9d3c0] rounded-[28px] p-6 shadow-[0_18px_45px_rgba(49,68,25,0.08)]">
                        <div className="flex items-center justify-between mb-5">
                            <h3 className="text-lg font-bold text-[#233116]">Why people use it</h3>
                            <span className="text-2xl">🌱</span>
                        </div>
                        <div className="space-y-3">
                            {trustPoints.map((point) => (
                                <div
                                    key={point}
                                    className="flex items-start gap-3 rounded-2xl bg-[#f8f5ec] border border-[#ece5d2] px-4 py-3"
                                >
                                    <span className="mt-0.5 text-[#5f7b33]">●</span>
                                    <p className="text-sm leading-relaxed text-[#546248]">{point}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            <section className="py-20 px-6 bg-white">
                <div className="max-w-7xl mx-auto">
                    <div className="max-w-2xl mb-12">
                        <span className="inline-block text-xs font-semibold uppercase tracking-[0.28em] text-[#5f7b33] mb-4">
                            What The Site Offers
                        </span>
                        <h2 className="text-3xl font-bold text-gray-800 mb-4">A calm, useful homepage should tell you what this platform is for.</h2>
                        <p className="text-gray-600 leading-relaxed">
                            These are the three ideas at the center of SmartAgriConnect: better timing, easier access, and stronger connection across the agricultural ecosystem.
                        </p>
                    </div>

                    <div className="grid gap-6 lg:grid-cols-3">
                        {platformPillars.map(({ title, description, accent }) => (
                            <div
                                key={title}
                                className={`rounded-[28px] border border-[#e8e1cf] bg-gradient-to-br ${accent} p-8 shadow-[0_12px_30px_rgba(70,88,40,0.06)]`}
                            >
                                <div className="w-12 h-12 rounded-2xl bg-white/80 border border-[#e4ddca] flex items-center justify-center text-[#5f7b33] font-bold mb-5">
                                    +
                                </div>
                                <h3 className="text-xl font-bold text-[#233116] mb-3 leading-snug">{title}</h3>
                                <p className="text-[#5d6a4d] leading-relaxed">{description}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <section className="py-20 px-6 bg-[#f7f8f3]">
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-12">
                        <div className="max-w-2xl">
                            <span className="inline-block text-xs font-semibold uppercase tracking-[0.28em] text-[#5f7b33] mb-4">
                                Built For Real Users
                            </span>
                            <h2 className="text-3xl font-bold text-gray-800 mb-4">SmartAgriConnect is useful when it feels relevant to the people actually using it.</h2>
                            <p className="text-gray-600 leading-relaxed">
                                The platform is shaped around different roles, but the experience stays connected so everyone still works inside the same agricultural network.
                            </p>
                        </div>
                        <Link
                            to="/community/all"
                            className="inline-flex items-center justify-center bg-[#233116] text-white px-6 py-3 rounded-xl no-underline font-semibold text-sm hover:bg-[#31451d] transition-colors"
                        >
                            See The Community
                        </Link>
                    </div>

                    <div className="grid gap-6 lg:grid-cols-3">
                        {audienceGroups.map(({ label, description, links }) => (
                            <div key={label} className="bg-white border border-[#e6e8df] rounded-[28px] p-7 shadow-[0_14px_32px_rgba(60,79,32,0.05)]">
                                <h3 className="text-xl font-bold text-[#233116] mb-3">{label}</h3>
                                <p className="text-[#5e6656] leading-relaxed mb-6">{description}</p>
                                <div className="flex flex-wrap gap-3">
                                    {links.map(({ label: linkLabel, href }) => (
                                        <Link
                                            key={linkLabel}
                                            to={href === 'marketplace' ? marketplaceLink : href === 'consultant' ? consultantLink : href}
                                            className="inline-flex items-center rounded-full border border-[#d8decc] bg-[#f7f9f2] px-4 py-2 text-sm font-semibold text-[#35501b] no-underline hover:bg-[#eef3e5] transition-colors"
                                        >
                                            {linkLabel}
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <section className="px-6 pb-20 bg-[#f7f8f3]">
                <div className="max-w-7xl mx-auto">
                    <div className="rounded-[32px] bg-[#233116] text-white px-8 py-10 md:px-12 md:py-12 flex flex-col lg:flex-row gap-8 lg:items-center lg:justify-between shadow-[0_24px_60px_rgba(25,40,12,0.18)]">
                        <div className="max-w-2xl">
                            <span className="inline-block text-xs font-semibold uppercase tracking-[0.28em] text-[#b7d08b] mb-4">
                                SmartAgriConnect
                            </span>
                            <h2 className="text-3xl font-bold mb-4">A better home page should feel like an introduction, not a menu.</h2>
                            <p className="text-white/75 leading-relaxed">
                                This platform exists to make agricultural information, trade, and support feel easier to reach and easier to trust.
                            </p>
                        </div>

                        {!isAuthenticated && (
                            <div className="flex flex-wrap gap-3">
                                <Link
                                    to="/register"
                                    className="inline-flex items-center justify-center bg-[#b7d08b] text-[#233116] px-6 py-3 rounded-xl no-underline font-semibold hover:bg-[#c7de9f] transition-colors"
                                >
                                    Create Account
                                </Link>
                                <Link
                                    to="/login"
                                    className="inline-flex items-center justify-center border border-white/25 bg-white/10 text-white px-6 py-3 rounded-xl no-underline font-semibold hover:bg-white/15 transition-colors"
                                >
                                    Sign In
                                </Link>
                            </div>
                        )}
                    </div>
                </div>
            </section>
        </div>
    );
};

export default Home;

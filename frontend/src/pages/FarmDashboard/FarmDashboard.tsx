import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { FarmDashboardAnalytics } from '../../types';

const FarmDashboard: React.FC = () => {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState<FarmDashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      const response = await api.get('/farm/dashboard');
      if (response.data.success) {
        setAnalytics(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <div className="text-6xl mb-4 animate-bounce">🌾</div>
        <p className="text-gray-600 text-lg">Loading farm data...</p>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <div className="text-5xl mb-4">🌱</div>
        <p className="text-gray-600 text-lg">No data available yet.</p>
        <p className="text-gray-400 text-sm mt-1">Start by adding fields, crops, and weather records.</p>
      </div>
    );
  }

  const summaryCards = [
    {
      icon: '🏡', label: 'Total Fields',
      value: String(analytics.summary.totalFields), sub: '',
      card: 'bg-green-50 border-green-200', val: 'text-[#2d5016]',
    },
    {
      icon: '🌱', label: 'Active Crops',
      value: String(analytics.summary.activeCrops),
      sub: `of ${analytics.summary.totalCrops} total`,
      card: 'bg-yellow-50 border-yellow-200', val: 'text-yellow-700',
    },
    {
      icon: '🌾', label: 'Harvested Crops',
      value: String(analytics.summary.harvestedCrops),
      sub: 'Completed cycles',
      card: 'bg-amber-50 border-amber-200', val: 'text-amber-700',
    },
    {
      icon: '🌤', label: 'Weather Logs',
      value: String(analytics.weatherData.length),
      sub: 'Last 30 days',
      card: 'bg-blue-50 border-blue-200', val: 'text-blue-700',
    },
  ];

  return (
    <div className="page-shell space-y-6 2xl:space-y-8">

      {/* Page title */}
      <div>
        <h1 className="text-2xl font-bold text-[#2d5016] 2xl:text-3xl">Welcome, {user?.name} 🌾</h1>
        <p className="mt-1 text-sm text-gray-500 2xl:text-base">Here's a snapshot of your farm today.</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 2xl:gap-5">
        {summaryCards.map((c, i) => (
          <div key={i} className={`${c.card} flex items-start gap-3 rounded-xl border p-4 shadow-sm 2xl:p-5`}>
            <span className="text-3xl 2xl:text-4xl">{c.icon}</span>
            <div className="min-w-0">
              <p className="mb-1 text-xs text-gray-500 2xl:text-sm">{c.label}</p>
              <p className={`break-words text-lg font-bold leading-tight 2xl:text-2xl ${c.val}`}>{c.value}</p>
              {c.sub && <p className="mt-1 text-xs text-gray-400 2xl:text-sm">{c.sub}</p>}
            </div>
          </div>
        ))}
      </div>

      {/* Crop status quick view */}
      {analytics.cropStatusDistribution.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-[#2d5016] 2xl:text-lg">🌱 Crop Status</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 2xl:gap-4">
            {analytics.cropStatusDistribution.map((s, i) => {
              const stageMap: Record<string, { icon: string; color: string }> = {
                planted:    { icon: '🌱', color: 'bg-green-100 text-green-700 border-green-200' },
                growing:    { icon: '🌿', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
                active:     { icon: '🌿', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
                flowering:  { icon: '🌸', color: 'bg-pink-100 text-pink-700 border-pink-200' },
                harvesting: { icon: '🌾', color: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
                harvested:  { icon: '✅', color: 'bg-gray-100 text-gray-600 border-gray-200' },
                failed:     { icon: '❌', color: 'bg-red-100 text-red-700 border-red-200' },
              };
              const stage = stageMap[s._id.toLowerCase()] ?? { icon: '🌱', color: 'bg-gray-100 text-gray-600 border-gray-200' };
              const label = s._id.charAt(0).toUpperCase() + s._id.slice(1);
              return (
                <div key={i} className={`${stage.color} rounded-xl border p-3 text-center 2xl:p-4`}>
                  <span className="text-2xl 2xl:text-3xl">{stage.icon}</span>
                  <p className="mt-1 text-xs font-semibold 2xl:text-sm">{label}</p>
                  <p className="text-xl font-bold 2xl:text-2xl">{s.count}</p>
                  <p className="text-xs opacity-70 2xl:text-sm">crops</p>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};

export default FarmDashboard;

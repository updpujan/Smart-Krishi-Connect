import React, { useState, useEffect } from 'react';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import api from '../../utils/api';
import { FarmDashboardAnalytics } from '../../types';

const PIE_COLORS = ['#2d5016', '#4a7c2a', '#6aad3c', '#f59e0b', '#ef4444', '#6366f1'];

const FarmAnalytics: React.FC = () => {
  const [data, setData] = useState<FarmDashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/farm/dashboard').then(res => {
      if (res.data.success) setData(res.data.data);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <div className="text-5xl mb-4 animate-bounce">📊</div>
        <p className="text-gray-500">Loading analytics...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <div className="text-5xl mb-4">📊</div>
        <p className="text-gray-600 font-medium">No analytics data available yet.</p>
        <p className="text-gray-400 text-sm mt-1">Add crops and weather records to see charts.</p>
      </div>
    );
  }

  // Crop status pie
  const cropStatusData = data.cropStatusDistribution.map(s => ({
    name: s._id.charAt(0).toUpperCase() + s._id.slice(1),
    value: s.count,
  }));

  // Crop yield bar
  const yieldData = data.cropYield.map(y => ({
    name: y._id,
    yield: y.totalYield,
    count: y.count,
  }));

  // Weather trends (last 10 records)
  const weatherData = [...data.weatherData].slice(-10).map(w => ({
    date: new Date(w.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    temp: w.temperature,
    humidity: w.humidity,
    rainfall: w.rainfall,
  }));

  const SectionTitle: React.FC<{ icon: string; title: string; sub: string }> = ({ icon, title, sub }) => (
    <div className="mb-4">
      <h2 className="text-base font-bold text-[#2d5016] flex items-center gap-2">{icon} {title}</h2>
      <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
    </div>
  );

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[#2d5016] flex items-center gap-2">📊 Analytics</h1>
        <p className="text-gray-500 text-sm mt-1">Visual insights into your farm's performance.</p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Fields', value: data.summary.totalFields, icon: '🏡', color: 'text-[#2d5016]', bg: 'bg-green-50 border-green-200' },
          { label: 'Active Crops', value: data.summary.activeCrops, icon: '🌿', color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
          { label: 'Harvested Crops', value: data.summary.harvestedCrops, icon: '🌾', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
          { label: 'Weather Records', value: data.weatherData.length, icon: '🌤', color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' },
        ].map((k, i) => (
          <div key={i} className={`${k.bg} border rounded-2xl p-4 shadow-sm`}>
            <span className="text-2xl">{k.icon}</span>
            <p className="text-xs text-gray-400 mt-2">{k.label}</p>
            <p className={`text-lg font-bold ${k.color}`}>{k.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Crop Status Pie */}
        {cropStatusData.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
            <SectionTitle icon="🌱" title="Crop Status Distribution" sub="Current status breakdown" />
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={cropStatusData} cx="50%" cy="50%" innerRadius={55} outerRadius={90}
                  dataKey="value" nameKey="name" label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
                  labelLine={false}>
                  {cropStatusData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}

      </div>

      {/* Crop Yield */}
      {yieldData.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          <SectionTitle icon="🌾" title="Crop Yield" sub="Total yield by crop type" />
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={yieldData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="yield" fill="#2d5016" radius={[4, 4, 0, 0]} name="Yield (kg)" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Weather Trends */}
      {weatherData.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          <SectionTitle icon="🌤" title="Weather Trends" sub="Temperature, humidity & rainfall (last 10 records)" />
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={weatherData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} />
              <YAxis yAxisId="left" tick={{ fontSize: 10 }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} />
              <Tooltip />
              <Legend />
              <Line yAxisId="left" type="monotone" dataKey="temp" stroke="#ef4444" strokeWidth={2} dot={{ r: 3 }} name="Temp (°C)" />
              <Line yAxisId="left" type="monotone" dataKey="humidity" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} name="Humidity (%)" />
              <Line yAxisId="right" type="monotone" dataKey="rainfall" stroke="#06b6d4" strokeWidth={2} dot={{ r: 3 }} name="Rainfall (mm)" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

export default FarmAnalytics;

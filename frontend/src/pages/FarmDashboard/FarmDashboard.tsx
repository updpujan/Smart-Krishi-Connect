import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { FarmDashboardAnalytics } from '../../types';

const COLORS = ['#2d5016', '#4a7c2a', '#6ba84f', '#8bc34a', '#aed581', '#c5e1a5'];

const FarmDashboard: React.FC = () => {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState<FarmDashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.roles.includes('farmer')) {
      fetchAnalytics();
    }
  }, [user]);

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

  if (!user?.roles.includes('farmer')) {
    return (
      <div className="text-center py-16 max-w-2xl mx-auto px-8">
        <h2 className="text-red-800 mb-4 text-2xl font-bold">Access Denied</h2>
        <p className="text-gray-600">You need to be a farmer to access this page. Apply for farmer role in your profile.</p>
      </div>
    );
  }

  if (loading) {
    return <div className="text-center py-16 text-gray-600">Loading analytics...</div>;
  }

  if (!analytics) {
    return <div className="text-center py-16 text-gray-600">No data available</div>;
  }

  // Format monthly data for charts
  const formatMonthlyData = (data: Array<{ _id: { year: number; month: number }; total: number }>) => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return data.map(item => ({
      month: `${monthNames[item._id.month - 1]} ${item._id.year}`,
      value: item.total,
    }));
  };

  const monthlyExpensesData = formatMonthlyData(analytics.monthlyExpenses);
  const monthlyRevenueData = formatMonthlyData(analytics.monthlyRevenue);

  // Format weather data
  const weatherChartData = analytics.weatherData.slice(-7).map(item => ({
    date: new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    temperature: item.temperature,
    humidity: item.humidity,
    rainfall: item.rainfall,
  }));

  // Format expenses by category
  const expensesByCategoryData = analytics.expensesByCategory.map(item => ({
    name: item._id.charAt(0).toUpperCase() + item._id.slice(1),
    value: item.total,
  }));

  // Format revenue by source
  const revenueBySourceData = analytics.revenueBySource.map(item => ({
    name: item._id.replace('_', ' ').split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
    value: item.total,
  }));

  // Format crop yield
  const cropYieldData = analytics.cropYield.map(item => ({
    name: item._id,
    yield: item.totalYield,
    count: item.count,
  }));

  // Format crop status
  const cropStatusData = analytics.cropStatusDistribution.map(item => ({
    name: item._id.charAt(0).toUpperCase() + item._id.slice(1),
    value: item.count,
  }));

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-[#2d5016] mb-2 text-3xl font-bold">Farm Dashboard</h1>
        <p className="text-gray-600">Welcome, {user.name}! Here's your farm analytics overview.</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white p-6 rounded-lg shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm mb-1">Total Fields</p>
              <p className="text-3xl font-bold text-[#2d5016]">{analytics.summary.totalFields}</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 text-[#2d5016]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm mb-1">Active Crops</p>
              <p className="text-3xl font-bold text-[#2d5016]">{analytics.summary.activeCrops}</p>
              <p className="text-xs text-gray-500 mt-1">of {analytics.summary.totalCrops} total</p>
            </div>
            <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm mb-1">Total Revenue</p>
              <p className="text-3xl font-bold text-green-600">NPR {analytics.summary.totalRevenue.toLocaleString()}</p>
              <p className="text-xs text-gray-500 mt-1">This year</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm mb-1">Net Profit</p>
              <p className={`text-3xl font-bold ${analytics.summary.profit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                NPR {analytics.summary.profit.toLocaleString()}
              </p>
              <p className="text-xs text-gray-500 mt-1">Revenue - Expenses</p>
            </div>
            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${analytics.summary.profit >= 0 ? 'bg-green-100' : 'bg-red-100'}`}>
              <svg className={`w-6 h-6 ${analytics.summary.profit >= 0 ? 'text-green-600' : 'text-red-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Monthly Revenue vs Expenses */}
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h3 className="text-xl font-semibold mb-4 text-[#2d5016]">Monthly Revenue vs Expenses</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={monthlyExpensesData.map((exp, idx) => ({
              ...exp,
              expenses: exp.value,
              revenue: monthlyRevenueData[idx]?.value || 0,
            }))}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip formatter={(value: number) => `NPR ${value.toLocaleString()}`} />
              <Legend />
              <Line type="monotone" dataKey="revenue" stroke="#4a7c2a" strokeWidth={2} name="Revenue" />
              <Line type="monotone" dataKey="expenses" stroke="#ef4444" strokeWidth={2} name="Expenses" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Expenses by Category */}
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h3 className="text-xl font-semibold mb-4 text-[#2d5016]">Expenses by Category</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={expensesByCategoryData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {expensesByCategoryData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value: number) => `NPR ${value.toLocaleString()}`} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Revenue by Source */}
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h3 className="text-xl font-semibold mb-4 text-[#2d5016]">Revenue by Source</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={revenueBySourceData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip formatter={(value: number) => `NPR ${value.toLocaleString()}`} />
              <Bar dataKey="value" fill="#4a7c2a" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Crop Yield */}
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h3 className="text-xl font-semibold mb-4 text-[#2d5016]">Top Crop Yields</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={cropYieldData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip formatter={(value: number) => `${value.toLocaleString()} kg`} />
              <Bar dataKey="yield" fill="#2d5016" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts Row 3 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Weather Data */}
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h3 className="text-xl font-semibold mb-4 text-[#2d5016]">Weather Trends (Last 7 Days)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={weatherChartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis yAxisId="left" />
              <YAxis yAxisId="right" orientation="right" />
              <Tooltip />
              <Legend />
              <Line yAxisId="left" type="monotone" dataKey="temperature" stroke="#ef4444" strokeWidth={2} name="Temperature (°C)" />
              <Line yAxisId="right" type="monotone" dataKey="humidity" stroke="#3b82f6" strokeWidth={2} name="Humidity (%)" />
              <Line yAxisId="right" type="monotone" dataKey="rainfall" stroke="#06b6d4" strokeWidth={2} name="Rainfall (mm)" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Crop Status Distribution */}
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h3 className="text-xl font-semibold mb-4 text-[#2d5016]">Crop Status Distribution</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={cropStatusData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, value }) => `${name}: ${value}`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {cropStatusData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h3 className="text-xl font-semibold mb-4 text-[#2d5016]">Quick Actions</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Link
            to="/marketplace/create"
            className="bg-[#2d5016] text-white px-4 py-3 rounded text-center no-underline transition-colors hover:bg-[#4a7c2a]"
          >
            Add Product
          </Link>
          <Link
            to="/jobs/create"
            className="bg-[#2d5016] text-white px-4 py-3 rounded text-center no-underline transition-colors hover:bg-[#4a7c2a]"
          >
            Post Job
          </Link>
          <Link
            to="/consultant"
            className="bg-[#2d5016] text-white px-4 py-3 rounded text-center no-underline transition-colors hover:bg-[#4a7c2a]"
          >
            Find Expert
          </Link>
          <Link
            to="/profile"
            className="bg-[#2d5016] text-white px-4 py-3 rounded text-center no-underline transition-colors hover:bg-[#4a7c2a]"
          >
            View Profile
          </Link>
        </div>
      </div>
    </div>
  );
};

export default FarmDashboard;

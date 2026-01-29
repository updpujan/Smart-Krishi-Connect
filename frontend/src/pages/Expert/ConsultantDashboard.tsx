import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';

interface ExpertStats {
    totalEarnings: number;
    totalPackages: number;
    activePackages: number;
    totalSubscribers: number;
    activeSubscribers: number;
    averageRating: number;
    recentSubscriptions: any[];
}

const ConsultantDashboard: React.FC = () => {
    const [stats, setStats] = useState<ExpertStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const { user } = useAuth();

    useEffect(() => {
        fetchStats();
    }, []);

    const fetchStats = async () => {
        try {
            const response = await api.get('/expert/stats');
            if (response.data.success) {
                setStats(response.data.data);
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to fetch dashboard stats');
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    if (loading) {
        return <div className="p-8 text-center text-gray-600">Loading dashboard...</div>;
    }

    if (error) {
        return (
            <div className="p-8">
                <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg">
                    {error}
                </div>
            </div>
        );
    }

    if (!stats) {
        return <div className="p-8 text-center text-gray-600">No data available</div>;
    }

    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-gray-800">Welcome back, {user?.name}</h1>
                <p className="text-gray-500">Here's an overview of your consultation business.</p>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                {/* Total Earnings */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-gray-500 text-sm font-medium">Total Earnings</h3>
                        <span className="p-2 bg-green-100 text-green-600 rounded-full">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800">NPR {stats.totalEarnings.toLocaleString()}</p>
                </div>

                {/* Active Packages */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-gray-500 text-sm font-medium">Active Packages</h3>
                        <span className="p-2 bg-blue-100 text-blue-600 rounded-full">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                            </svg>
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800">{stats.activePackages} / {stats.totalPackages}</p>
                    <p className="text-xs text-gray-500 mt-1">packages active</p>
                </div>

                {/* Active Subscribers */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-gray-500 text-sm font-medium">Active Subscribers</h3>
                        <span className="p-2 bg-purple-100 text-purple-600 rounded-full">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800">{stats.activeSubscribers}</p>
                    <p className="text-xs text-gray-500 mt-1">{stats.totalSubscribers} total subscribers</p>
                </div>

                {/* Average Rating */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-gray-500 text-sm font-medium">Average Rating</h3>
                        <span className="p-2 bg-yellow-100 text-yellow-600 rounded-full">
                            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                            </svg>
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800">
                        {stats.averageRating > 0 ? stats.averageRating.toFixed(1) : 'N/A'}
                        {stats.averageRating > 0 && <span className="text-yellow-500 ml-1">★</span>}
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Recent Subscriptions */}
                <div className="lg:col-span-2 bg-white rounded-lg shadow-sm border border-gray-100 p-6">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-lg font-bold text-gray-800">Recent Subscriptions</h2>
                        <Link to="/expert/my-packages" className="text-[#2d5016] text-sm hover:underline">
                            View All
                        </Link>
                    </div>
                    {stats.recentSubscriptions.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="min-w-full text-sm">
                                <thead>
                                    <tr className="border-b border-gray-100">
                                        <th className="text-left py-3 font-medium text-gray-500">Subscriber</th>
                                        <th className="text-left py-3 font-medium text-gray-500">Package</th>
                                        <th className="text-left py-3 font-medium text-gray-500">Date</th>
                                        <th className="text-left py-3 font-medium text-gray-500">Amount</th>
                                        <th className="text-left py-3 font-medium text-gray-500">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {stats.recentSubscriptions.map((sub: any) => (
                                        <tr key={sub._id} className="border-b border-gray-50 last:border-none">
                                            <td className="py-3 text-gray-900">
                                                {typeof sub.user === 'object' ? (sub.user.organizationName || sub.user.name) : 'User'}
                                            </td>
                                            <td className="py-3 text-gray-600">
                                                {typeof sub.package === 'object' ? sub.package.title : 'Package'}
                                            </td>
                                            <td className="py-3 text-gray-500">{formatDate(sub.createdAt)}</td>
                                            <td className="py-3 text-gray-900 font-medium">NPR {sub.amount?.toLocaleString() || 0}</td>
                                            <td className="py-3">
                                                <span className={`px-2 py-0.5 rounded text-xs ${sub.isActive && new Date(sub.endDate) > new Date()
                                                        ? 'bg-green-50 text-green-700 border border-green-200'
                                                        : 'bg-red-50 text-red-700 border border-red-200'
                                                    }`}>
                                                    {sub.isActive && new Date(sub.endDate) > new Date() ? 'Active' : 'Expired'}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="text-gray-500 text-center py-8">No subscriptions yet</p>
                    )}
                </div>

                {/* Quick Actions */}
                <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
                    <h2 className="text-lg font-bold text-gray-800 mb-4">Quick Actions</h2>
                    <div className="space-y-3">
                        <Link
                            to="/expert/my-packages"
                            className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                        >
                            <span className="p-2 bg-[#2d5016] text-white rounded-full">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                                </svg>
                            </span>
                            <span className="text-gray-700 font-medium">Create Package</span>
                        </Link>
                        <Link
                            to="/expert/messages"
                            className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                        >
                            <span className="p-2 bg-blue-600 text-white rounded-full">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                                </svg>
                            </span>
                            <span className="text-gray-700 font-medium">View Messages</span>
                        </Link>
                        <Link
                            to="/expert/packages"
                            className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                        >
                            <span className="p-2 bg-purple-600 text-white rounded-full">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                </svg>
                            </span>
                            <span className="text-gray-700 font-medium">Browse Job Portal</span>
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ConsultantDashboard;

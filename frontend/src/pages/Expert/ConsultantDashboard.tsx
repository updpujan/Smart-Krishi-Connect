import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { getEffectiveMeetingStatus, getEffectiveMeetingStatusLabel } from '../../utils/meetingStatus';

interface ExpertStats {
    totalEarned: number;
    pendingAmount: number;
    withdrawalAmount: number;
    totalPackages: number;
    activePackages: number;
    totalClients: number;
    averageRating: number;
    recentBookings: any[];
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
                        <h3 className="text-gray-500 text-sm font-medium">Total Earned</h3>
                        <span className="p-2 bg-green-100 text-green-600 rounded-full">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800">NRS {stats.totalEarned.toLocaleString()}</p>
                </div>

                {/* Pending Earnings */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-gray-500 text-sm font-medium">Pending Earnings</h3>
                        <span className="p-2 bg-yellow-100 text-yellow-600 rounded-full">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800">NRS {stats.pendingAmount.toLocaleString()}</p>
                    <p className="text-xs text-gray-500 mt-1">from upcoming meetings</p>
                </div>

                {/* Withdrawable */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-gray-500 text-sm font-medium">Withdrawable</h3>
                        <span className="p-2 bg-blue-100 text-blue-600 rounded-full">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800">NRS {stats.withdrawalAmount.toLocaleString()}</p>
                    <p className="text-xs text-gray-500 mt-1">
                        <Link to="/expert/payment-requests" className="text-[#2d5016] hover:underline">
                            Request Withdrawal →
                        </Link>
                    </p>
                </div>

                {/* Total Clients */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-gray-500 text-sm font-medium">Total Clients</h3>
                        <span className="p-2 bg-purple-100 text-purple-600 rounded-full">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800">{stats.totalClients}</p>
                    <p className="text-xs text-gray-500 mt-1">
                        {stats.activePackages} / {stats.totalPackages} packages active
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Recent Bookings */}
                <div className="lg:col-span-2 bg-white rounded-lg shadow-sm border border-gray-100 p-6">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-lg font-bold text-gray-800">Recent Bookings</h2>
                        <Link to="/expert/meetings" className="text-[#2d5016] text-sm hover:underline">
                            View All Meetings
                        </Link>
                    </div>
                    {stats.recentBookings.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="min-w-full text-sm">
                                <thead>
                                    <tr className="border-b border-gray-100">
                                        <th className="text-left py-3 font-medium text-gray-500">Client</th>
                                        <th className="text-left py-3 font-medium text-gray-500">Package</th>
                                        <th className="text-left py-3 font-medium text-gray-500">Date</th>
                                        <th className="text-left py-3 font-medium text-gray-500">Amount</th>
                                        <th className="text-left py-3 font-medium text-gray-500">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {stats.recentBookings.map((booking: any) => (
                                        <tr key={booking._id} className="border-b border-gray-50 last:border-none">
                                            <td className="py-3 text-gray-900">
                                                {typeof booking.user === 'object' ? (booking.user.organizationName || booking.user.name) : 'User'}
                                            </td>
                                            <td className="py-3 text-gray-600">
                                                {typeof booking.package === 'object' ? booking.package.title : 'Package'}
                                            </td>
                                            <td className="py-3 text-gray-500">{formatDate(booking.selectedDate)}</td>
                                            <td className="py-3 text-gray-900 font-medium">NRS {booking.consultantEarning?.toLocaleString() || 0}</td>
                                            <td className="py-3">
                                                {(() => {
                                                    const status = getEffectiveMeetingStatus(booking);
                                                    const cls = status === 'missed'
                                                        ? 'bg-red-50 text-red-700 border border-red-200'
                                                        : status === 'cancelled'
                                                            ? 'bg-gray-100 text-gray-700 border border-gray-200'
                                                        : status === 'completed'
                                                            ? 'bg-green-50 text-green-700 border border-green-200'
                                                            : status === 'ongoing'
                                                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                                                : 'bg-yellow-50 text-yellow-700 border border-yellow-200';
                                                    return (
                                                        <span className={`px-2 py-0.5 rounded text-xs ${cls}`}>
                                                            {getEffectiveMeetingStatusLabel(status)}
                                                        </span>
                                                    );
                                                })()}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="text-gray-500 text-center py-8">No bookings yet</p>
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
                            to="/expert/meetings"
                            className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                        >
                            <span className="p-2 bg-blue-600 text-white rounded-full">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                </svg>
                            </span>
                            <span className="text-gray-700 font-medium">View Meetings</span>
                        </Link>
                        <Link
                            to="/expert/payment-requests"
                            className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                        >
                            <span className="p-2 bg-purple-600 text-white rounded-full">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                                </svg>
                            </span>
                            <span className="text-gray-700 font-medium">Payment Requests</span>
                        </Link>
                        <Link
                            to="/expert/availability"
                            className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                        >
                            <span className="p-2 bg-orange-500 text-white rounded-full">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                            </span>
                            <span className="text-gray-700 font-medium">Manage Availability</span>
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ConsultantDashboard;

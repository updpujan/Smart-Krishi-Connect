import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import Message from '../../components/Message';

interface DashboardStats {
    earnings: number;
    salesCount: number;
    pendingOrders: number;
    products: {
        total: number;
        lowStock: number;
    };
    recentOrders: any[];
    salesChart: { _id: string; amount: number }[];
}

const VendorDashboard: React.FC = () => {
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const { user } = useAuth();

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const response = await api.get('/vendor/stats');
                if (response.data.success) {
                    setStats(response.data.data);
                }
            } catch (err: any) {
                setError(err.response?.data?.message || 'Failed to fetch dashboard stats');
            } finally {
                setLoading(false);
            }
        };
        fetchStats();
    }, []);

    if (loading) return <div className="p-8 text-center">Loading dashboard...</div>;

    if (!stats) return <div className="p-8 text-center text-red-500">Failed to load dashboard data.</div>;

    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-gray-800">Welcome back, {user?.name}</h1>
                <p className="text-gray-500">Here's what's happening with your store today.</p>
            </div>

            {error && <Message type="error" message={error} onClose={() => setError('')} />}

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-gray-500 text-sm font-medium">Total Earnings</h3>
                        <span className="p-2 bg-green-100 text-green-600 rounded-full">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800">Rs. {stats.earnings.toLocaleString()}</p>
                </div>

                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-gray-500 text-sm font-medium">Completed Orders</h3>
                        <span className="p-2 bg-blue-100 text-blue-600 rounded-full">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800">{stats.salesCount}</p>
                </div>

                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-gray-500 text-sm font-medium">Pending Orders</h3>
                        <span className="p-2 bg-yellow-100 text-yellow-600 rounded-full">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800">{stats.pendingOrders}</p>
                </div>

                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-gray-500 text-sm font-medium">Active Products</h3>
                        <span className="p-2 bg-purple-100 text-purple-600 rounded-full">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800">{stats.products.total}</p>
                    {stats.products.lowStock > 0 && (
                        <p className="text-xs text-red-500 mt-1">{stats.products.lowStock} low stock items</p>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Recent Orders - Takes up 2 columns */}
                <div className="lg:col-span-2 bg-white rounded-lg shadow-sm border border-gray-100 p-6">
                    <h2 className="text-lg font-bold text-gray-800 mb-4">Recent Orders</h2>
                    {stats.recentOrders.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="min-w-full text-sm">
                                <thead>
                                    <tr className="border-b border-gray-100">
                                        <th className="text-left py-3 font-medium text-gray-500">Order ID</th>
                                        <th className="text-left py-3 font-medium text-gray-500">Date</th>
                                        <th className="text-left py-3 font-medium text-gray-500">Customer</th>
                                        <th className="text-left py-3 font-medium text-gray-500">Total</th>
                                        <th className="text-left py-3 font-medium text-gray-500">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {stats.recentOrders.map((order: any) => (
                                        <tr key={order._id} className="border-b border-gray-50 last:border-none">
                                            <td className="py-3 text-gray-900 font-mono">{order.orderId}</td>
                                            <td className="py-3 text-gray-500">{new Date(order.createdAt).toLocaleDateString()}</td>
                                            <td className="py-3 text-gray-900">{order.buyer?.name || 'Guest'}</td>
                                            <td className="py-3 text-gray-900 font-medium">Rs. {order.totalAmount}</td>
                                            <td className="py-3">
                                                <span className={`px-2 py-0.5 rounded text-xs lowercase border ${order.orderStatus === 'placed' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                                        order.orderStatus === 'processing' ? 'bg-yellow-50 text-yellow-700 border-yellow-200' :
                                                            order.orderStatus === 'shipped' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                                                                order.orderStatus === 'delivered' ? 'bg-green-50 text-green-700 border-green-200' :
                                                                    'bg-red-50 text-red-700 border-red-200'
                                                    }`}>
                                                    {order.orderStatus}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="text-gray-500">No recent orders.</p>
                    )}
                </div>

                {/* Earning Chart Placeholder - Takes up 1 column */}
                <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
                    <h2 className="text-lg font-bold text-gray-800 mb-4">Earnings (Last 7 Days)</h2>
                    {stats.salesChart.length > 0 ? (
                        <div className="space-y-3">
                            {stats.salesChart.map((point) => (
                                <div key={point._id} className="flex justify-between items-center text-sm">
                                    <span className="text-gray-500">{new Date(point._id).toLocaleDateString(undefined, { weekday: 'short' })}</span>
                                    <div className="flex-1 mx-3 h-2 bg-gray-100 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-[#2d5016] rounded-full"
                                            style={{ width: `${Math.min(100, (point.amount / Math.max(...stats.salesChart.map(p => p.amount))) * 100)}%` }}
                                        ></div>
                                    </div>
                                    <span className="font-medium">Rs. {point.amount}</span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="h-40 flex items-center justify-center text-gray-400">
                            No sales data yet
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default VendorDashboard;

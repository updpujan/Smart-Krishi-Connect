import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import Message from '../../components/Message';

const SellerOrdersPage: React.FC = () => {
    const [orders, setOrders] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const { isAuthenticated, user } = useAuth();

    useEffect(() => {
        if (isAuthenticated) {
            fetchOrders();
        }
    }, [isAuthenticated]);

    const fetchOrders = async () => {
        try {
            setLoading(true);
            const response = await api.get('/orders/seller');
            if (response.data.success) {
                setOrders(response.data.data);
            }
        } catch (err) {
            setError('Failed to fetch orders');
        } finally {
            setLoading(false);
        }
    };

    const updateStatus = async (orderId: string, newStatus: string) => {
        try {
            const response = await api.put(`/orders/${orderId}/status`, { status: newStatus });
            if (response.data.success) {
                setSuccessMessage(`Order updated to ${newStatus}`);
                setTimeout(() => setSuccessMessage(''), 3000);
                // Refresh orders
                fetchOrders();
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to update status');
            setTimeout(() => setError(''), 3000);
        }
    };

    if (!isAuthenticated || (user?.role !== 'admin' && !user?.roles?.includes('farmer') && !user?.roles?.includes('organization'))) {
        return <div className="p-16 text-center text-gray-500">Access denied. Only sellers can view this page.</div>;
    }

    if (loading) return <div className="p-16 text-center text-gray-500">Loading orders...</div>;

    return (
        <div className="h-full p-8">
            <h1 className="text-2xl font-bold text-gray-800 mb-8">Manage Orders</h1>

            {successMessage && <Message type="success" message={successMessage} onClose={() => setSuccessMessage('')} />}
            {error && <Message type="error" message={error} onClose={() => setError('')} />}

            {orders.length === 0 ? (
                <div className="bg-white rounded-lg shadow-md p-12 text-center">
                    <p className="text-gray-500 text-lg">No orders received yet.</p>
                </div>
            ) : (
                <div className="overflow-x-auto bg-white rounded-lg shadow">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Order ID</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Customer</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Items</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {orders.map((order) => (
                                <tr key={order._id}>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                        {order.orderId}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        {new Date(order.createdAt).toLocaleDateString()}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        <div className="flex flex-col">
                                            <span className="font-medium text-gray-900">{order.shippingAddress.fullName}</span>
                                            <span className="text-xs">{order.shippingAddress.city}, {order.shippingAddress.phone}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-500">
                                        <div className="max-w-xs truncate">
                                            {order.items.map((item: any) => `${item.product?.name} (${item.quantity})`).join(', ')}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                        Rs. {order.totalAmount}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                      ${order.orderStatus === 'placed' ? 'bg-blue-100 text-blue-800' :
                                                order.orderStatus === 'processing' ? 'bg-yellow-100 text-yellow-800' :
                                                    order.orderStatus === 'shipped' ? 'bg-purple-100 text-purple-800' :
                                                        order.orderStatus === 'delivered' ? 'bg-green-100 text-green-800' :
                                                            'bg-red-100 text-red-800'}`}>
                                            {order.orderStatus}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                        <div className="flex gap-2">
                                            {/* Status Update Actions */}
                                            {order.orderStatus === 'placed' && (
                                                <button
                                                    onClick={() => updateStatus(order._id, 'processing')}
                                                    className="text-blue-600 hover:text-blue-900 bg-transparent border border-blue-600 rounded px-2 py-1 text-xs cursor-pointer hover:bg-blue-50"
                                                >
                                                    Processing
                                                </button>
                                            )}
                                            {order.orderStatus === 'processing' && (
                                                <button
                                                    onClick={() => updateStatus(order._id, 'shipped')}
                                                    className="text-purple-600 hover:text-purple-900 bg-transparent border border-purple-600 rounded px-2 py-1 text-xs cursor-pointer hover:bg-purple-50"
                                                >
                                                    Ship
                                                </button>
                                            )}
                                            {order.orderStatus === 'shipped' && (
                                                <button
                                                    onClick={() => updateStatus(order._id, 'delivered')}
                                                    className="text-green-600 hover:text-green-900 bg-transparent border border-green-600 rounded px-2 py-1 text-xs cursor-pointer hover:bg-green-50"
                                                >
                                                    Deliver
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default SellerOrdersPage;

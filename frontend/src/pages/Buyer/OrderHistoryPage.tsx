import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import Message from '../../components/Message';

const OrderHistoryPage: React.FC = () => {
    const [orders, setOrders] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [searchParams] = useSearchParams();
    const [message, setMessage] = useState('');
    const [messageType, setMessageType] = useState<'success' | 'error'>('success');
    const { isAuthenticated } = useAuth();

    useEffect(() => {
        if (isAuthenticated) {
            fetchOrders();
        }
    }, [isAuthenticated]);

    useEffect(() => {
        if (searchParams.get('status') === 'success') {
            setMessage('Order placed successfully! You can track its status here.');
            setMessageType('success');
        }
    }, [searchParams]);

    const fetchOrders = async () => {
        try {
            const response = await api.get('/orders/my-orders');
            if (response.data.success) {
                setOrders(response.data.data);
            }
        } catch (err) {
            setError('Failed to fetch orders');
        } finally {
            setLoading(false);
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'placed': return 'bg-blue-100 text-blue-800';
            case 'processing': return 'bg-yellow-100 text-yellow-800';
            case 'shipped': return 'bg-purple-100 text-purple-800';
            case 'delivered': return 'bg-green-100 text-green-800';
            case 'cancelled': return 'bg-red-100 text-red-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    if (loading) return <div className="p-16 text-center text-gray-500">Loading your orders...</div>;

    return (
        <div className="max-w-6xl mx-auto p-4 md:p-8">
            <h1 className="text-3xl font-bold text-[#2d5016] mb-8">Order History</h1>

            {message && <Message type={messageType} message={message} onClose={() => setMessage('')} />}
            {error && <Message type="error" message={error} onClose={() => setError('')} />}

            {orders.length === 0 ? (
                <div className="bg-white rounded-lg shadow-md p-12 text-center">
                    <svg className="w-16 h-16 mx-auto text-gray-300 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                    <p className="text-gray-500 text-lg">You haven't placed any orders yet.</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {orders.map((order) => (
                        <div key={order._id} className="bg-white rounded-lg shadow-md overflow-hidden border border-gray-100">
                            {/* Order Header */}
                            <div className="bg-gray-50 px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-200">
                                <div className="flex flex-col md:flex-row md:gap-8">
                                    <div>
                                        <span className="block text-xs text-gray-500 uppercase font-medium">Order ID</span>
                                        <span className="text-gray-900 font-medium font-mono">{order.orderId}</span>
                                    </div>
                                    <div>
                                        <span className="block text-xs text-gray-500 uppercase font-medium">Date Placed</span>
                                        <span className="text-gray-900">{new Date(order.createdAt).toLocaleDateString()}</span>
                                    </div>
                                    <div>
                                        <span className="block text-xs text-gray-500 uppercase font-medium">Total Amount</span>
                                        <span className="text-gray-900 font-bold">Rs. {order.totalAmount}</span>
                                    </div>
                                </div>
                                <div>
                                    <span className={`px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wide ${getStatusColor(order.orderStatus)}`}>
                                        {order.orderStatus}
                                    </span>
                                </div>
                            </div>

                            {/* Order Items */}
                            <div className="p-6">
                                <div className="mb-4">
                                    <h4 className="text-sm font-medium text-gray-500 mb-2">Items from {order.seller?.organizationName || order.seller?.name || 'Seller'}</h4>
                                </div>

                                <div className="divide-y divide-gray-100">
                                    {order.items.map((item: any, idx: number) => (
                                        <div key={idx} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                                            <img
                                                src={item.product?.images?.[0] ? `http://localhost:5000/${item.product.images[0]}` : 'https://via.placeholder.com/80'}
                                                alt={item.product?.name || 'Product'}
                                                className="w-16 h-16 object-cover rounded bg-gray-100"
                                            />
                                            <div className="flex-1">
                                                <h4 className="font-medium text-gray-900">{item.product?.name || 'Product Item'}</h4>
                                                <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
                                            </div>
                                            <div className="font-medium text-gray-900">
                                                Rs. {item.price}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Footer Info */}
                                <div className="mt-6 pt-4 border-t border-gray-100 flex justify-between items-center">
                                    <div className="text-sm">
                                        <span className="text-gray-500">Payment: </span>
                                        <span className="font-medium capitalize">{order.paymentMethod.replace(/_/g, ' ')}</span>
                                        <span className={`ml-2 text-xs px-2 py-0.5 rounded ${order.paymentStatus === 'completed' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                            {order.paymentStatus}
                                        </span>
                                    </div>
                                    {order.trackingNumber && (
                                        <div className="text-sm">
                                            <span className="text-gray-500">Tracking: </span>
                                            <span className="font-mono font-medium">{order.trackingNumber}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default OrderHistoryPage;

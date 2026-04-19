import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import OrderBillModal from '../../components/Billing/OrderBillModal';
import { formatCurrency, getOrderDeliveryCharge, getOrderDisplayTotal, getOrderItemsTotal } from '../../utils/orderBilling';
import { confirmDialog } from '@/lib/confirm-dialog';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';

const SellerOrdersPage: React.FC = () => {
    const [orders, setOrders] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
    const [billModal, setBillModal] = useState<{ open: boolean; orderId: string | null }>({ open: false, orderId: null });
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
            showErrorToast('Failed to fetch orders.');
        } finally {
            setLoading(false);
        }
    };

    const updateStatus = async (orderId: string, newStatus: string) => {
        try {
            const response = await api.put(`/orders/${orderId}/status`, { status: newStatus });
            if (response.data.success) {
                showSuccessToast(`Order status updated to ${newStatus}.`);
                fetchOrders();
                // Refresh the selected order if open
                if (selectedOrder?._id === orderId) {
                    const updated = orders.find(o => o._id === orderId);
                    if (updated) setSelectedOrder({ ...updated, orderStatus: newStatus });
                    else setSelectedOrder(null);
                }
            }
        } catch (err: any) {
            showErrorToast(err.response?.data?.message || 'Failed to update status.');
        }
    };

    const confirmCash = async (orderId: string) => {
        if (!(await confirmDialog({
            title: 'Confirm cash payment?',
            description: 'Use this only after you have received cash for the delivered order.',
            confirmLabel: 'Confirm cash',
        }))) return;
        try {
            const response = await api.put(`/orders/${orderId}/confirm-cash`);
            if (response.data.success) {
                showSuccessToast('Cash payment confirmed.');
                fetchOrders();
                setSelectedOrder(null);
            }
        } catch (err: any) {
            showErrorToast(err.response?.data?.message || 'Failed to confirm cash.');
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'placed': return 'bg-blue-100 text-blue-800';
            case 'processing': return 'bg-yellow-100 text-yellow-800';
            case 'shipped': return 'bg-purple-100 text-purple-800';
            case 'delivered': return 'bg-green-100 text-green-800';
            case 'cancelled': return 'bg-red-100 text-red-800';
            case 'refunded': return 'bg-orange-100 text-orange-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    const getPaymentBadge = (method: string, status: string) => {
        if (method === 'cash_on_delivery') {
            return (
                <span className={`px-2 py-0.5 text-xs font-semibold rounded-full ${status === 'completed' ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'}`}>
                    Cash on Delivery {status === 'completed' ? '✓ Paid' : '(Pending)'}
                </span>
            );
        }
        return (
            <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-purple-100 text-purple-800">
                Online (Khalti) ✓
            </span>
        );
    };

    if (!isAuthenticated || (user?.role !== 'admin' && !user?.roles?.includes('farmer') && !user?.roles?.includes('organization'))) {
        return <div className="page-shell text-center text-gray-500">Access denied. Only sellers can view this page.</div>;
    }

    if (loading) return <div className="page-shell text-center text-gray-500">Loading orders...</div>;

    return (
        <div className="page-shell h-full">
            <h1 className="text-2xl font-bold text-gray-800 mb-8">Manage Orders</h1>

            {orders.length === 0 ? (
                <div className="bg-white rounded-lg shadow-md p-12 text-center">
                    <p className="text-gray-500 text-lg">No orders received yet.</p>
                </div>
            ) : (
                <div className="overflow-hidden rounded-lg border border-[#dfe8d3] bg-white shadow">
                    <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px] divide-y divide-gray-200">
                        <thead className="bg-[#f7faef]">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Order ID</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Customer</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Items</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Payment</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {orders.map((order) => (
                                <tr
                                    key={order._id}
                                    className="hover:bg-gray-50 cursor-pointer transition-colors"
                                    onClick={() => setSelectedOrder(order)}
                                >
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                        {order.orderId}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        {new Date(order.createdAt).toLocaleDateString()}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        <div className="flex flex-col">
                                            <span className="font-medium text-gray-900">{order.shippingAddress?.fullName}</span>
                                            <span className="text-xs">{order.shippingAddress?.city}, {order.shippingAddress?.phone}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-500">
                                        <div className="max-w-xs truncate">
                                            {order.items?.map((item: any) => `${item.product?.name || 'Item'} (${item.quantity})`).join(', ')}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                        <div className="flex flex-col">
                                            <span>{formatCurrency(getOrderDisplayTotal(order))}</span>
                                            <span className="text-xs font-normal text-gray-500">
                                                Delivery: {formatCurrency(getOrderDeliveryCharge(order))}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                        {getPaymentBadge(order.paymentMethod, order.paymentStatus)}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusColor(order.orderStatus)}`}>
                                            {order.orderStatus}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium" onClick={(e) => e.stopPropagation()}>
                                        <div className="flex gap-2">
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
                                            {order.paymentMethod === 'cash_on_delivery' && order.paymentStatus !== 'completed' && order.orderStatus === 'delivered' && (
                                                <button
                                                    onClick={() => confirmCash(order._id)}
                                                    className="text-orange-600 hover:text-orange-900 bg-transparent border border-orange-600 rounded px-2 py-1 text-xs cursor-pointer hover:bg-orange-50"
                                                >
                                                    Confirm Cash
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    </div>
                </div>
            )}

            {/* Order Detail Modal */}
            {selectedOrder && (
                <div className="app-overlay z-50 flex items-center justify-center p-4" onClick={() => setSelectedOrder(null)}>
                    <div className="app-modal-panel max-h-[90vh] w-full max-w-2xl overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                        <div className="border-b border-[#dfe8d3] bg-[#fbfcf6] p-6">
                            <div className="flex justify-between items-start">
                                <div>
                                    <h2 className="text-xl font-bold text-gray-800">Order #{selectedOrder.orderId}</h2>
                                    <p className="text-sm text-gray-500">{new Date(selectedOrder.createdAt).toLocaleString()}</p>
                                </div>
                                <button
                                    onClick={() => setSelectedOrder(null)}
                                    className="rounded-full bg-[#e8eedc] p-2 transition-colors hover:bg-[#dbe7cb]"
                                >
                                    <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                        </div>

                        <div className="p-6 space-y-6">
                            {/* Status & Payment */}
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="flex-1 rounded-xl border border-[#dfe8d3] bg-[#f4f8ec] p-4">
                                    <p className="text-xs text-gray-500 uppercase font-medium mb-1">Order Status</p>
                                    <span className={`px-3 py-1 text-sm font-semibold rounded-full ${getStatusColor(selectedOrder.orderStatus)}`}>
                                        {selectedOrder.orderStatus}
                                    </span>
                                </div>
                                <div className="flex-1 rounded-xl border border-[#dfe8d3] bg-[#f4f8ec] p-4">
                                    <p className="text-xs text-gray-500 uppercase font-medium mb-1">Payment</p>
                                    <div className="flex items-center gap-2">
                                        {getPaymentBadge(selectedOrder.paymentMethod, selectedOrder.paymentStatus)}
                                    </div>
                                </div>
                            </div>

                            {/* Buyer Info */}
                            <div className="rounded-xl border border-[#d9e6ca] bg-[#eef5e2] p-4">
                                <h3 className="text-sm font-semibold text-gray-700 mb-2">Buyer Information</h3>
                                <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                                    <div>
                                        <span className="text-gray-500">Name:</span>
                                        <span className="ml-1 font-medium">{selectedOrder.shippingAddress?.fullName}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Phone:</span>
                                        <span className="ml-1 font-medium">{selectedOrder.shippingAddress?.phone}</span>
                                    </div>
                                    <div className="col-span-2">
                                        <span className="text-gray-500">Address:</span>
                                        <span className="ml-1 font-medium">
                                            {selectedOrder.shippingAddress?.addressLine1}, {selectedOrder.shippingAddress?.city}, {selectedOrder.shippingAddress?.state} {selectedOrder.shippingAddress?.zipCode}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Order Items */}
                            <div>
                                <h3 className="text-sm font-semibold text-gray-700 mb-3">Order Items</h3>
                                <div className="space-y-3">
                                    {selectedOrder.items?.map((item: any, idx: number) => (
                                        <div key={idx}>
                                            <div className={`flex flex-col gap-3 rounded-lg p-3 sm:flex-row sm:items-center ${item.refund ? 'border border-orange-200 bg-orange-50' : 'bg-gray-50'}`}>
                                                <img
                                                    src={item.product?.images?.[0] ? `http://localhost:5000/${item.product.images[0]}` : 'https://via.placeholder.com/48'}
                                                    alt={item.product?.name || 'Product'}
                                                    className="w-12 h-12 rounded object-cover bg-gray-200"
                                                />
                                                <div className="flex-1">
                                                    <p className="font-medium text-gray-900">{item.product?.name || 'Product'}</p>
                                                    <p className="text-sm text-gray-500">Qty: {item.quantity} × Rs. {item.price}</p>
                                                </div>
                                                <div className="text-right">
                                                    <span className="font-bold text-gray-900">Rs. {item.price * item.quantity}</span>
                                                    {item.refund && (
                                                        <span className="block text-xs text-orange-600 font-semibold mt-1">Refunded</span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Refund Details */}
                                            {item.refund && (
                                                <div className="mt-2 ml-3 p-3 bg-orange-50 border-l-4 border-orange-400 rounded text-sm space-y-2">
                                                    <div>
                                                        <p className="font-semibold text-orange-900">Refund Status: <span className="capitalize">{item.refund.status}</span></p>
                                                    </div>
                                                    <div>
                                                        <p className="text-gray-700"><span className="font-medium">Reason:</span> {item.refund.reason}</p>
                                                    </div>
                                                    {item.refund.adminNote && (
                                                        <div>
                                                            <p className="text-gray-700"><span className="font-medium">Admin Note:</span> {item.refund.adminNote}</p>
                                                        </div>
                                                    )}
                                                    {item.refund.proofImage && (
                                                        <div>
                                                            <p className="font-medium text-gray-700 mb-1">Proof Image:</p>
                                                            <img
                                                                src={`http://localhost:5000/${item.refund.proofImage}`}
                                                                alt="Refund Proof"
                                                                className="w-32 h-32 rounded border border-orange-200 object-cover"
                                                            />
                                                        </div>
                                                    )}
                                                    <div className="text-xs text-orange-700 pt-1">
                                                        Refunded on: {new Date(item.refund.reviewedAt || item.refund.createdAt).toLocaleString()}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Total */}
                            <div className="space-y-2 border-t border-gray-200 pt-4">
                                <div className="flex justify-between items-center text-sm text-gray-600">
                                    <span>Items Total</span>
                                    <span className="font-medium text-gray-900">{formatCurrency(getOrderItemsTotal(selectedOrder))}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm text-gray-600">
                                    <span>Delivery Charge</span>
                                    <span className="font-medium text-gray-900">{formatCurrency(getOrderDeliveryCharge(selectedOrder))}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-lg font-bold text-gray-800">Total</span>
                                    <span className="text-lg font-bold text-[#2d5016]">{formatCurrency(getOrderDisplayTotal(selectedOrder))}</span>
                                </div>
                            </div>

                            {/* Delivery Info */}
                            {selectedOrder.deliveredAt && (
                                <div className="bg-green-50 rounded-lg p-3 text-sm text-green-700">
                                    Delivered on: {new Date(selectedOrder.deliveredAt).toLocaleString()}
                                </div>
                            )}

                            {/* Actions */}
                            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                                <button
                                    onClick={() => setBillModal({ open: true, orderId: selectedOrder._id })}
                                    className="flex-1 rounded-lg border border-[#2d5016] px-4 py-2 font-medium text-[#2d5016] transition-colors hover:bg-[#eef5e3]"
                                >
                                    View Bill
                                </button>
                                {selectedOrder.orderStatus === 'placed' && (
                                    <button onClick={() => { updateStatus(selectedOrder._id, 'processing'); setSelectedOrder(null); }}
                                        className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer border-none font-medium">
                                        Mark Processing
                                    </button>
                                )}
                                {selectedOrder.orderStatus === 'processing' && (
                                    <button onClick={() => { updateStatus(selectedOrder._id, 'shipped'); setSelectedOrder(null); }}
                                        className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 cursor-pointer border-none font-medium">
                                        Mark Shipped
                                    </button>
                                )}
                                {selectedOrder.orderStatus === 'shipped' && (
                                    <button onClick={() => { updateStatus(selectedOrder._id, 'delivered'); setSelectedOrder(null); }}
                                        className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 cursor-pointer border-none font-medium">
                                        Mark Delivered
                                    </button>
                                )}
                                {selectedOrder.paymentMethod === 'cash_on_delivery' && selectedOrder.paymentStatus !== 'completed' && selectedOrder.orderStatus === 'delivered' && (
                                    <button onClick={() => confirmCash(selectedOrder._id)}
                                        className="flex-1 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 cursor-pointer border-none font-medium">
                                        Confirm Cash Received
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <OrderBillModal
                open={billModal.open}
                orderId={billModal.orderId}
                onClose={() => setBillModal({ open: false, orderId: null })}
            />
        </div>
    );
};

export default SellerOrdersPage;

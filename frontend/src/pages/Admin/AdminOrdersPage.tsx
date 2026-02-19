import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';

interface OrderItemData {
    product: { _id: string; name: string; price: number; images?: string[] };
    quantity: number;
    price: number;
}

interface OrderData {
    _id: string;
    orderId: string;
    buyer: { _id: string; name: string; email: string; phone?: string };
    seller: { _id: string; name: string; email: string; phone?: string };
    items: OrderItemData[];
    totalAmount: number;
    shippingAddress?: { street?: string; city?: string; district?: string; province?: string };
    paymentMethod: string;
    paymentStatus: string;
    orderStatus: string;
    createdAt: string;
}

interface PaymentData {
    _id: string;
    transactionId: string;
    amount: number;
    pidx: string;
    status: string;
    paymentGateway: string;
    createdAt: string;
}

const AdminOrdersPage: React.FC = () => {
    const [orders, setOrders] = useState<OrderData[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [orderStatusFilter, setOrderStatusFilter] = useState('');
    const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ total: 0, pages: 1 });
    const [selectedOrder, setSelectedOrder] = useState<OrderData | null>(null);
    const [paymentData, setPaymentData] = useState<PaymentData | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);

    const fetchOrders = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.set('page', page.toString());
            params.set('limit', '20');
            if (search) params.set('search', search);
            if (orderStatusFilter) params.set('orderStatus', orderStatusFilter);
            if (paymentStatusFilter) params.set('paymentStatus', paymentStatusFilter);

            const res = await api.get(`/admin/orders-manage?${params.toString()}`);
            if (res.data.success) {
                setOrders(res.data.data.orders);
                setPagination(res.data.data.pagination);
            }
        } catch (err) { console.error('Error fetching orders:', err); }
        finally { setLoading(false); }
    }, [page, search, orderStatusFilter, paymentStatusFilter]);

    useEffect(() => { fetchOrders(); }, [fetchOrders]);
    useEffect(() => { setPage(1); }, [search, orderStatusFilter, paymentStatusFilter]);

    const openOrderDetail = async (order: OrderData) => {
        setSelectedOrder(order);
        setDetailLoading(true);
        try {
            const res = await api.get(`/admin/orders-manage/${order._id}`);
            if (res.data.success) {
                setSelectedOrder(res.data.data.order);
                setPaymentData(res.data.data.payment);
            }
        } catch (err) { console.error('Error fetching order detail:', err); }
        finally { setDetailLoading(false); }
    };

    const getOrderStatusBadge = (status: string) => {
        const map: Record<string, { label: string; color: string }> = {
            pending: { label: 'Pending', color: 'bg-yellow-100 text-yellow-700' },
            processing: { label: 'Processing', color: 'bg-blue-100 text-blue-700' },
            shipped: { label: 'Shipped', color: 'bg-indigo-100 text-indigo-700' },
            delivered: { label: 'Delivered', color: 'bg-green-100 text-green-700' },
            cancelled: { label: 'Cancelled', color: 'bg-red-100 text-red-700' },
        };
        return map[status] || { label: status, color: 'bg-gray-100 text-gray-700' };
    };

    const getPaymentBadge = (status: string) => {
        const map: Record<string, { label: string; color: string }> = {
            pending: { label: 'Pending', color: 'bg-yellow-100 text-yellow-700' },
            paid: { label: 'Paid', color: 'bg-green-100 text-green-700' },
            completed: { label: 'Completed', color: 'bg-green-100 text-green-700' },
            failed: { label: 'Failed', color: 'bg-red-100 text-red-700' },
        };
        return map[status] || { label: status, color: 'bg-gray-100 text-gray-700' };
    };

    return (
        <div className="p-6 min-h-full">
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-800">Order Management</h1>
                <p className="text-gray-500 text-sm mt-1">View all orders, buyer/seller info, items, and payment details</p>
            </div>

            {/* Search & Filters */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
                <div className="flex flex-wrap gap-3">
                    <div className="flex-1 min-w-[240px]">
                        <div className="relative">
                            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input type="text" placeholder="Search by order ID..." value={search} onChange={e => setSearch(e.target.value)} className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30 focus:border-[#2d5016]" />
                        </div>
                    </div>
                    <select value={orderStatusFilter} onChange={e => setOrderStatusFilter(e.target.value)} className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30">
                        <option value="">All Order Status</option>
                        <option value="pending">Pending</option>
                        <option value="processing">Processing</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                    </select>
                    <select value={paymentStatusFilter} onChange={e => setPaymentStatusFilter(e.target.value)} className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30">
                        <option value="">All Payment Status</option>
                        <option value="pending">Pending</option>
                        <option value="paid">Paid</option>
                        <option value="completed">Completed</option>
                        <option value="failed">Failed</option>
                    </select>
                </div>
            </div>

            {/* Orders Table */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-20 text-gray-500">Loading orders...</div>
                ) : orders.length === 0 ? (
                    <div className="flex items-center justify-center py-20 text-gray-500">No orders found</div>
                ) : (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-200">
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Order ID</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Buyer</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Seller</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Items</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Total</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Order Status</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Payment</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Date</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {orders.map(order => {
                                        const orderBadge = getOrderStatusBadge(order.orderStatus);
                                        const payBadge = getPaymentBadge(order.paymentStatus);
                                        return (
                                            <tr key={order._id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer" onClick={() => openOrderDetail(order)}>
                                                <td className="px-4 py-3 font-mono text-xs text-gray-700">{order.orderId || order._id.slice(-8)}</td>
                                                <td className="px-4 py-3 text-gray-600">{order.buyer?.name || '—'}</td>
                                                <td className="px-4 py-3 text-gray-600">{order.seller?.name || '—'}</td>
                                                <td className="px-4 py-3 text-gray-600">{order.items?.length || 0}</td>
                                                <td className="px-4 py-3 font-medium text-gray-800">NPR {order.totalAmount}</td>
                                                <td className="px-4 py-3"><span className={`px-2 py-1 rounded-full text-xs font-medium ${orderBadge.color}`}>{orderBadge.label}</span></td>
                                                <td className="px-4 py-3"><span className={`px-2 py-1 rounded-full text-xs font-medium ${payBadge.color}`}>{payBadge.label}</span></td>
                                                <td className="px-4 py-3 text-gray-500 text-xs">{new Date(order.createdAt).toLocaleDateString()}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-gray-50">
                            <span className="text-xs text-gray-500">Showing {(page - 1) * 20 + 1} to {Math.min(page * 20, pagination.total)} of {pagination.total}</span>
                            <div className="flex gap-1">
                                <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1 text-xs rounded border disabled:opacity-40 hover:bg-gray-100">Prev</button>
                                <span className="px-3 py-1 text-xs text-gray-600">Page {page} of {pagination.pages}</span>
                                <button disabled={page >= pagination.pages} onClick={() => setPage(p => p + 1)} className="px-3 py-1 text-xs rounded border disabled:opacity-40 hover:bg-gray-100">Next</button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Order Detail Modal */}
            {selectedOrder && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => { setSelectedOrder(null); setPaymentData(null); }}>
                    <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between rounded-t-2xl">
                            <h2 className="text-lg font-bold text-gray-800">Order Details</h2>
                            <button onClick={() => { setSelectedOrder(null); setPaymentData(null); }} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
                        </div>
                        {detailLoading ? (
                            <div className="p-10 text-center text-gray-500">Loading...</div>
                        ) : (
                            <div className="p-6 space-y-6">
                                {/* Order Header */}
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="text-lg font-bold text-gray-800">#{selectedOrder.orderId || selectedOrder._id.slice(-8)}</h3>
                                        <div className="text-xs text-gray-400 mt-1">{new Date(selectedOrder.createdAt).toLocaleString()}</div>
                                    </div>
                                    <div className="flex gap-2">
                                        {(() => { const b = getOrderStatusBadge(selectedOrder.orderStatus); return <span className={`px-2 py-1 rounded-full text-xs font-medium ${b.color}`}>{b.label}</span>; })()}
                                        {(() => { const b = getPaymentBadge(selectedOrder.paymentStatus); return <span className={`px-2 py-1 rounded-full text-xs font-medium ${b.color}`}>{b.label}</span>; })()}
                                    </div>
                                </div>

                                {/* Buyer & Seller */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                                        <div className="text-xs font-semibold text-blue-600 mb-1">Buyer</div>
                                        <div className="text-sm font-medium">{selectedOrder.buyer?.name || '—'}</div>
                                        <div className="text-xs text-gray-500">{selectedOrder.buyer?.email}</div>
                                        {selectedOrder.buyer?.phone && <div className="text-xs text-gray-500">{selectedOrder.buyer.phone}</div>}
                                    </div>
                                    <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                                        <div className="text-xs font-semibold text-green-600 mb-1">Seller</div>
                                        <div className="text-sm font-medium">{selectedOrder.seller?.name || '—'}</div>
                                        <div className="text-xs text-gray-500">{selectedOrder.seller?.email}</div>
                                        {selectedOrder.seller?.phone && <div className="text-xs text-gray-500">{selectedOrder.seller.phone}</div>}
                                    </div>
                                </div>

                                {/* Items */}
                                <div>
                                    <h4 className="text-sm font-semibold text-gray-700 mb-2">Items</h4>
                                    <div className="space-y-2">
                                        {selectedOrder.items?.map((item, i) => (
                                            <div key={i} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                                                <div className="flex items-center gap-2">
                                                    {item.product?.images?.[0] ? (
                                                        <img src={item.product.images[0]} alt="" className="w-8 h-8 rounded object-cover" />
                                                    ) : (
                                                        <div className="w-8 h-8 rounded bg-gray-200 flex items-center justify-center text-[10px] text-gray-400">N/A</div>
                                                    )}
                                                    <div>
                                                        <div className="text-xs font-medium">{item.product?.name || 'Unknown Product'}</div>
                                                        <div className="text-[10px] text-gray-400">Qty: {item.quantity}</div>
                                                    </div>
                                                </div>
                                                <div className="text-xs font-medium">NPR {item.price}</div>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="flex justify-end mt-2 pt-2 border-t border-gray-200">
                                        <div className="text-sm font-bold text-gray-800">Total: NPR {selectedOrder.totalAmount}</div>
                                    </div>
                                </div>

                                {/* Shipping Address */}
                                {selectedOrder.shippingAddress && (
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <div className="text-xs font-semibold text-gray-600 mb-1">Shipping Address</div>
                                        <div className="text-sm text-gray-700">
                                            {[
                                                selectedOrder.shippingAddress.street,
                                                selectedOrder.shippingAddress.city,
                                                selectedOrder.shippingAddress.district,
                                                selectedOrder.shippingAddress.province,
                                            ].filter(Boolean).join(', ') || '—'}
                                        </div>
                                    </div>
                                )}

                                {/* Payment Info */}
                                {paymentData && (
                                    <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3">
                                        <div className="text-xs font-semibold text-indigo-600 mb-1">Payment Information</div>
                                        <div className="grid grid-cols-2 gap-2 text-xs">
                                            <div><span className="text-gray-500">Transaction ID:</span> <span className="font-mono">{paymentData.transactionId}</span></div>
                                            <div><span className="text-gray-500">Amount:</span> NPR {paymentData.amount}</div>
                                            <div><span className="text-gray-500">Gateway:</span> {paymentData.paymentGateway}</div>
                                            <div><span className="text-gray-500">PIDX:</span> <span className="font-mono text-[10px]">{paymentData.pidx}</span></div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminOrdersPage;

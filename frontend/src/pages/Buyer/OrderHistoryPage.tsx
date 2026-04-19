import React, { useState, useEffect } from 'react';
import { useSearchParams, Link, useLocation } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import OrderBillModal from '../../components/Billing/OrderBillModal';
import { formatCurrency, getOrderDeliveryCharge, getOrderDisplayTotal, getOrderItemsTotal } from '../../utils/orderBilling';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';

const OrderHistoryPage: React.FC = () => {
    const [orders, setOrders] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchParams] = useSearchParams();
    const [refundModal, setRefundModal] = useState<{ open: boolean; orderId: string; productId: string; productName: string; amount: number }>({ open: false, orderId: '', productId: '', productName: '', amount: 0 });
    const [billModal, setBillModal] = useState<{ open: boolean; orderId: string | null }>({ open: false, orderId: null });
    const [refundReason, setRefundReason] = useState('');
    const [refundProofImage, setRefundProofImage] = useState<File | null>(null);
    const [myRefundRequests, setMyRefundRequests] = useState<any[]>([]);
    const { isAuthenticated } = useAuth();
    const location = useLocation();

    useEffect(() => {
        if (isAuthenticated) {
            fetchOrders();
            fetchMyRefundRequests();
        }
    }, [isAuthenticated]);

    useEffect(() => {
        if (searchParams.get('status') === 'success') {
            showSuccessToast('Order placed successfully. You can track it here.');
        }
    }, [searchParams]);

    const fetchOrders = async () => {
        try {
            const response = await api.get('/orders/my-orders');
            if (response.data.success) {
                setOrders(response.data.data);
            }
        } catch (err) {
            showErrorToast('Failed to fetch orders.');
        } finally {
            setLoading(false);
        }
    };

    const fetchMyRefundRequests = async () => {
        try {
            const response = await api.get('/products/my-refund-requests');
            if (response.data.success) {
                setMyRefundRequests(response.data.data);
            }
        } catch (_) {
            // silently ignore
        }
    };

    const handleRefundRequest = async () => {
        if (!refundReason.trim()) return;
        try {
            const formData = new FormData();
            formData.append('orderId', refundModal.orderId);
            formData.append('productId', refundModal.productId);
            formData.append('reason', refundReason);
            if (refundProofImage) {
                formData.append('proofImage', refundProofImage);
            }

            const response = await api.post('/products/refund-request', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            if (response.data.success) {
                showSuccessToast('Refund request submitted successfully.');
                setRefundModal({ open: false, orderId: '', productId: '', productName: '', amount: 0 });
                setRefundReason('');
                setRefundProofImage(null);
                fetchMyRefundRequests();
            }
        } catch (err: any) {
            showErrorToast(err.response?.data?.message || 'Failed to submit refund request.');
            setRefundModal({ open: false, orderId: '', productId: '', productName: '', amount: 0 });
            setRefundReason('');
            setRefundProofImage(null);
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

    const isWithin3Days = (deliveredAt: string) => {
        if (!deliveredAt) return false;
        const deliveredDate = new Date(deliveredAt);
        const now = new Date();
        const diffMs = now.getTime() - deliveredDate.getTime();
        const diffDays = diffMs / (1000 * 60 * 60 * 24);
        return diffDays <= 3;
    };

    // Build a lookup: "orderId_productId" -> refund request
    const refundLookup: Record<string, any> = {};
    myRefundRequests.forEach((req) => {
        const orderId = req.order?._id || req.order;
        const productId = req.product?._id || req.product;
        if (orderId && productId) {
            refundLookup[`${orderId}_${productId}`] = req;
        }
    });

    const getRefundStatusBadge = (status: string) => {
        switch (status) {
            case 'pending':
                return { label: 'Pending', cls: 'bg-yellow-100 text-yellow-700 border border-yellow-300' };
            case 'processing':
                return { label: 'Processing', cls: 'bg-blue-100 text-blue-700 border border-blue-300' };
            case 'approved':
                return { label: 'Accepted', cls: 'bg-green-100 text-green-700 border border-green-300' };
            case 'rejected':
                return { label: 'Rejected', cls: 'bg-red-100 text-red-700 border border-red-300' };
            default:
                return { label: status, cls: 'bg-gray-100 text-gray-600 border border-gray-300' };
        }
    };

    if (loading) return <div className="p-16 text-center text-gray-500">Loading your orders...</div>;

    return (
        <div className="max-w-6xl mx-auto p-4 md:p-8">
            <h1 className="text-3xl font-bold text-[#2d5016] mb-8">Order History</h1>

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
                            {(() => {
                                const itemTotal = getOrderItemsTotal(order);
                                const deliveryCharge = getOrderDeliveryCharge(order);
                                const totalPaid = getOrderDisplayTotal(order);

                                return (
                        <>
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
                                        <span className="text-gray-900 font-bold">{formatCurrency(totalPaid)}</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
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
                                                <h4 className="font-medium text-gray-900">
                                                    <Link
                                                        to={
                                                            location.pathname.startsWith('/buyer')
                                                                ? `/buyer/marketplace/${item.product?._id}`
                                                                : location.pathname.startsWith('/vendor')
                                                                ? `/vendor/market/product/${item.product?._id}`
                                                                : `/marketplace/${item.product?._id}`
                                                        }
                                                        className="hover:text-[#2d5016] text-gray-900 no-underline"
                                                    >
                                                        {item.product?.name || 'Product Item'}
                                                    </Link>
                                                </h4>
                                                <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
                                                {/* Refund section: show status badge if request exists, or button if eligible */}
                                                {item.product?.isRefundable && order.orderStatus === 'delivered' && (() => {
                                                    const key = `${order._id}_${item.product._id}`;
                                                    const existing = refundLookup[key];
                                                    if (existing) {
                                                        const badge = getRefundStatusBadge(existing.status);
                                                        return (
                                                            <div className="mt-1 flex flex-wrap items-center gap-2">
                                                                <span className={`text-xs px-2 py-0.5 rounded font-medium ${badge.cls}`}>
                                                                    Refund: {badge.label}
                                                                </span>
                                                                <span className="text-xs text-gray-600 font-medium">Rs. {existing.amount.toLocaleString()}</span>
                                                                {existing.status === 'processing' && (
                                                                    <span className="text-xs text-gray-500">Product pickup in progress</span>
                                                                )}
                                                                {existing.status === 'rejected' && existing.adminNote && (
                                                                    <span className="text-xs text-red-500" title={existing.adminNote}>Reason: {existing.adminNote}</span>
                                                                )}
                                                            </div>
                                                        );
                                                    }
                                                    if (isWithin3Days(order.deliveredAt)) {
                                                        return (
                                                            <button
                                                                onClick={() => setRefundModal({ open: true, orderId: order._id, productId: item.product._id, productName: item.product.name, amount: item.price * item.quantity })}
                                                                className="mt-1 text-xs text-orange-600 hover:text-orange-800 bg-transparent border border-orange-300 rounded px-2 py-1 cursor-pointer hover:bg-orange-50"
                                                            >
                                                                Request Refund
                                                            </button>
                                                        );
                                                    }
                                                    return null;
                                                })()}
                                            </div>
                                            <div className="font-medium text-gray-900">
                                                Rs. {item.price}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Footer Info */}
                                <div className="mt-6 pt-4 border-t border-gray-100 flex flex-wrap justify-between items-center gap-4">
                                    <div className="space-y-1 text-sm">
                                        <span className="text-gray-500">Payment: </span>
                                        <span className="font-medium capitalize">{order.paymentMethod?.replace(/_/g, ' ')}</span>
                                        <span className={`ml-2 text-xs px-2 py-0.5 rounded ${order.paymentStatus === 'completed' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                            {order.paymentStatus}
                                        </span>
                                        <p className="text-gray-600">Items Total: <span className="font-medium text-gray-900">{formatCurrency(itemTotal)}</span></p>
                                        <p className="text-gray-600">Delivery Charge: <span className="font-medium text-gray-900">{formatCurrency(deliveryCharge)}</span></p>
                                        <p className="text-gray-700">Total Paid: <span className="font-semibold text-gray-900">{formatCurrency(totalPaid)}</span></p>
                                    </div>
                                    <div className="flex flex-wrap items-center justify-end gap-3">
                                        {order.deliveredAt && (
                                            <div className="text-sm text-green-600">
                                                Delivered: {new Date(order.deliveredAt).toLocaleDateString()}
                                            </div>
                                        )}
                                        {order.orderStatus === 'delivered' && isWithin3Days(order.deliveredAt) && (
                                            <div className="text-sm">
                                                {order.items.map((item: any) => (
                                                    <Link
                                                        key={item.product?._id}
                                                        to={`${
                                                                location.pathname.startsWith('/buyer')
                                                                    ? '/buyer/marketplace'
                                                                    : location.pathname.startsWith('/vendor')
                                                                    ? '/vendor/market/product'
                                                                    : '/marketplace'
                                                            }/${item.product?._id}?orderId=${order._id}`}
                                                        className="text-[#2d5016] hover:underline mr-3 text-xs"
                                                    >
                                                        Review {item.product?.name}
                                                    </Link>
                                                ))}
                                            </div>
                                        )}
                                        <button
                                            onClick={() => setBillModal({ open: true, orderId: order._id })}
                                            className="rounded-xl border border-[#2d5016] px-4 py-2 text-sm font-semibold text-[#2d5016] transition-colors hover:bg-[#eef5e3]"
                                        >
                                            Download Bill
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </>
                                );
                            })()}
                        </div>
                    ))}
                </div>
            )}

            {/* Refund Request Modal */}
            {refundModal.open && (
                <div className="app-overlay z-50 flex items-center justify-center p-4">
                    <div className="app-modal-panel w-full max-w-md p-6">
                        <h3 className="mb-1 text-lg font-bold text-[#2d5016]">Request Refund</h3>
                        <p className="text-sm text-gray-500 mb-1">Product: <span className="font-medium text-gray-700">{refundModal.productName}</span></p>
                        <p className="text-sm text-gray-500 mb-4">Amount paid: <span className="font-semibold text-[#2d5016]">Rs. {refundModal.amount.toLocaleString()}</span></p>
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Reason for refund</label>
                            <textarea
                                value={refundReason}
                                onChange={(e) => setRefundReason(e.target.value)}
                                rows={4}
                                className="w-full rounded-xl border border-[#cad8bb] px-3 py-2.5 shadow-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10"
                                placeholder="Please describe why you want a refund..."
                                required
                            />
                        </div>
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Proof Image (optional)</label>
                            <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => setRefundProofImage(e.target.files?.[0] || null)}
                                className="w-full text-sm text-gray-500 file:mr-3 file:rounded-lg file:border-0 file:bg-[#eaf2de] file:px-4 file:py-2 file:text-sm file:font-medium file:text-[#2d5016] hover:file:bg-[#dce9cc] file:cursor-pointer"
                            />
                            {refundProofImage && (
                                <div className="mt-2 flex items-center gap-2">
                                    <img
                                        src={URL.createObjectURL(refundProofImage)}
                                        alt="Proof preview"
                                        className="w-16 h-16 object-cover rounded border"
                                    />
                                    <button
                                        onClick={() => setRefundProofImage(null)}
                                        className="text-xs text-red-500 hover:text-red-700 bg-transparent border-none cursor-pointer"
                                    >
                                        Remove
                                    </button>
                                </div>
                            )}
                        </div>
                        <div className="flex gap-3 justify-end">
                            <button
                                onClick={() => { setRefundModal({ open: false, orderId: '', productId: '', productName: '', amount: 0 }); setRefundReason(''); setRefundProofImage(null); }}
                                className="rounded-xl bg-[#e5ebda] px-4 py-2 text-[#304823] transition-colors hover:bg-[#d7e3ca]"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleRefundRequest}
                                disabled={!refundReason.trim()}
                                className="px-4 py-2 bg-orange-600 text-white rounded hover:bg-orange-700 cursor-pointer border-none disabled:opacity-50"
                            >
                                Submit Request
                            </button>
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

export default OrderHistoryPage;

import React, { useState, useEffect } from 'react';
import api from '../../utils/api';

interface PaymentItem {
    productName: string;
    vendorName: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
}

interface PaymentSeller {
    sellerName: string;
    sellerEmail: string;
    amount: number;
}

interface Payment {
    _id: string;
    transactionId: string;
    pidx: string;
    amount: number;
    fee: number;
    paymentType: 'product' | 'rental' | 'subscription';
    status: string;
    payerPhone: string;
    buyerName: string;
    buyerEmail: string;
    buyerPhone: string;
    sellers: PaymentSeller[];
    orderId?: string;
    items?: PaymentItem[];
    expertName?: string;
    createdAt: string;
}

const AdminPaymentsPage: React.FC = () => {
    const [payments, setPayments] = useState<Payment[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState<string>('all');
    const [expandedRow, setExpandedRow] = useState<string | null>(null);

    useEffect(() => {
        fetchPayments();
    }, [filter]);

    const fetchPayments = async () => {
        try {
            setLoading(true);
            const params = filter !== 'all' ? { paymentType: filter } : {};
            const response = await api.get('/payments', { params });
            if (response.data.success) {
                setPayments(response.data.data);
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to fetch payments');
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleString('en-NP', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const formatAmount = (amount: number) => {
        return `Rs. ${(amount / 100).toLocaleString()}`;
    };

    const getPaymentTypeColor = (type: string) => {
        switch (type) {
            case 'product': return 'bg-blue-100 text-blue-800';
            case 'rental': return 'bg-orange-100 text-orange-800';
            case 'subscription': return 'bg-purple-100 text-purple-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    const toggleRowExpand = (paymentId: string) => {
        setExpandedRow(expandedRow === paymentId ? null : paymentId);
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-[#2d5016] border-t-transparent"></div>
            </div>
        );
    }

    return (
        <div className="p-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Payment Records</h1>
                    <p className="text-gray-500">View all successful Khalti payments</p>
                </div>

                <div className="flex gap-2">
                    <select
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                        className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2d5016] bg-white"
                    >
                        <option value="all">All Payments</option>
                        <option value="product">Products</option>
                        <option value="rental">Rentals</option>
                        <option value="subscription">Subscriptions</option>
                    </select>
                    <button
                        onClick={fetchPayments}
                        className="px-4 py-2 bg-[#2d5016] text-white rounded-lg hover:bg-[#1e3a0f] transition-colors"
                    >
                        Refresh
                    </button>
                </div>
            </div>

            {error && (
                <div className="bg-red-50 text-red-600 p-4 rounded-lg mb-4">
                    {error}
                </div>
            )}

            <div className="bg-white rounded-lg shadow overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px]">
                        <thead>
                            <tr className="bg-gray-50 border-b">
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    Date
                                </th>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    Transaction ID
                                </th>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    Type
                                </th>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    Buyer
                                </th>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    Seller(s)
                                </th>
                                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    Amount
                                </th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                    Details
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {payments.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                                        No payments found
                                    </td>
                                </tr>
                            ) : (
                                payments.map((payment) => (
                                    <React.Fragment key={payment._id}>
                                        <tr className="hover:bg-gray-50">
                                            <td className="px-4 py-4 text-sm text-gray-600">
                                                {formatDate(payment.createdAt)}
                                            </td>
                                            <td className="px-4 py-4">
                                                <p className="font-mono text-sm text-gray-800 truncate max-w-[150px]" title={payment.transactionId}>
                                                    {payment.transactionId}
                                                </p>
                                                {payment.orderId && (
                                                    <p className="text-xs text-gray-500 mt-1">
                                                        Order: {payment.orderId}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-4">
                                                <span className={`px-2 py-1 rounded-full text-xs font-medium capitalize ${getPaymentTypeColor(payment.paymentType)}`}>
                                                    {payment.paymentType}
                                                </span>
                                            </td>
                                            <td className="px-4 py-4">
                                                <p className="font-medium text-gray-800">{payment.buyerName}</p>
                                                <p className="text-xs text-gray-500">{payment.buyerEmail}</p>
                                                <p className="text-xs text-gray-400">{payment.payerPhone}</p>
                                            </td>
                                            <td className="px-4 py-4">
                                                {payment.paymentType === 'subscription' ? (
                                                    <p className="text-gray-800">{payment.expertName || 'Expert'}</p>
                                                ) : (
                                                    <>
                                                        {payment.sellers?.slice(0, 2).map((seller, index) => (
                                                            <p key={index} className="text-gray-800 text-sm">
                                                                {seller.sellerName}
                                                            </p>
                                                        ))}
                                                        {payment.sellers?.length > 2 && (
                                                            <p className="text-xs text-gray-500">
                                                                +{payment.sellers.length - 2} more
                                                            </p>
                                                        )}
                                                    </>
                                                )}
                                            </td>
                                            <td className="px-4 py-4 text-right">
                                                <p className="font-semibold text-[#2d5016]">
                                                    {formatAmount(payment.amount)}
                                                </p>
                                                {payment.fee > 0 && (
                                                    <p className="text-xs text-gray-400">
                                                        Fee: {formatAmount(payment.fee)}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                <button
                                                    onClick={() => toggleRowExpand(payment._id)}
                                                    className="text-[#2d5016] hover:underline text-sm font-medium"
                                                >
                                                    {expandedRow === payment._id ? 'Hide' : 'View'}
                                                </button>
                                            </td>
                                        </tr>

                                        {/* Expanded Details Row */}
                                        {expandedRow === payment._id && (
                                            <tr className="bg-gray-50">
                                                <td colSpan={7} className="px-4 py-4">
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                        {/* Items Details */}
                                                        {payment.items && payment.items.length > 0 && (
                                                            <div>
                                                                <h4 className="font-semibold text-gray-700 mb-3">Items Purchased</h4>
                                                                <div className="bg-white rounded-lg border overflow-hidden">
                                                                    <table className="w-full text-sm">
                                                                        <thead>
                                                                            <tr className="bg-gray-100">
                                                                                <th className="px-3 py-2 text-left">Product</th>
                                                                                <th className="px-3 py-2 text-left">Vendor</th>
                                                                                <th className="px-3 py-2 text-center">Qty</th>
                                                                                <th className="px-3 py-2 text-right">Price</th>
                                                                            </tr>
                                                                        </thead>
                                                                        <tbody className="divide-y">
                                                                            {payment.items.map((item, index) => (
                                                                                <tr key={index}>
                                                                                    <td className="px-3 py-2">{item.productName}</td>
                                                                                    <td className="px-3 py-2 text-gray-600">{item.vendorName}</td>
                                                                                    <td className="px-3 py-2 text-center">{item.quantity}</td>
                                                                                    <td className="px-3 py-2 text-right">Rs. {item.totalPrice.toLocaleString()}</td>
                                                                                </tr>
                                                                            ))}
                                                                        </tbody>
                                                                    </table>
                                                                </div>
                                                            </div>
                                                        )}

                                                        {/* Seller Breakdown */}
                                                        {payment.sellers && payment.sellers.length > 0 && (
                                                            <div>
                                                                <h4 className="font-semibold text-gray-700 mb-3">Seller Breakdown</h4>
                                                                <div className="bg-white rounded-lg border overflow-hidden">
                                                                    <table className="w-full text-sm">
                                                                        <thead>
                                                                            <tr className="bg-gray-100">
                                                                                <th className="px-3 py-2 text-left">Seller</th>
                                                                                <th className="px-3 py-2 text-left">Email</th>
                                                                                <th className="px-3 py-2 text-right">Amount</th>
                                                                            </tr>
                                                                        </thead>
                                                                        <tbody className="divide-y">
                                                                            {payment.sellers.map((seller, index) => (
                                                                                <tr key={index}>
                                                                                    <td className="px-3 py-2">{seller.sellerName}</td>
                                                                                    <td className="px-3 py-2 text-gray-600">{seller.sellerEmail}</td>
                                                                                    <td className="px-3 py-2 text-right">Rs. {seller.amount.toLocaleString()}</td>
                                                                                </tr>
                                                                            ))}
                                                                        </tbody>
                                                                    </table>
                                                                </div>
                                                            </div>
                                                        )}

                                                        {/* Payment Info */}
                                                        <div className="md:col-span-2">
                                                            <h4 className="font-semibold text-gray-700 mb-3">Payment Details</h4>
                                                            <div className="bg-white rounded-lg border p-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                                                <div>
                                                                    <p className="text-gray-500">PIDX</p>
                                                                    <p className="font-mono">{payment.pidx}</p>
                                                                </div>
                                                                <div>
                                                                    <p className="text-gray-500">Payer Phone</p>
                                                                    <p>{payment.payerPhone}</p>
                                                                </div>
                                                                <div>
                                                                    <p className="text-gray-500">Status</p>
                                                                    <span className="inline-block px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs">
                                                                        {payment.status}
                                                                    </span>
                                                                </div>
                                                                <div>
                                                                    <p className="text-gray-500">Net Amount</p>
                                                                    <p className="font-semibold">{formatAmount(payment.amount - payment.fee)}</p>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Summary Stats */}
            <div className="mt-6 grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-lg shadow p-4">
                    <p className="text-sm text-gray-500">Total Payments</p>
                    <p className="text-2xl font-bold text-gray-800">{payments.length}</p>
                </div>
                <div className="bg-white rounded-lg shadow p-4">
                    <p className="text-sm text-gray-500">Total Revenue</p>
                    <p className="text-2xl font-bold text-[#2d5016]">
                        {formatAmount(payments.reduce((sum, p) => sum + p.amount, 0))}
                    </p>
                </div>
                <div className="bg-white rounded-lg shadow p-4">
                    <p className="text-sm text-gray-500">Product Sales</p>
                    <p className="text-2xl font-bold text-blue-600">
                        {payments.filter(p => p.paymentType === 'product').length}
                    </p>
                </div>
                <div className="bg-white rounded-lg shadow p-4">
                    <p className="text-sm text-gray-500">Subscriptions</p>
                    <p className="text-2xl font-bold text-purple-600">
                        {payments.filter(p => p.paymentType === 'subscription').length}
                    </p>
                </div>
            </div>
        </div>
    );
};

export default AdminPaymentsPage;

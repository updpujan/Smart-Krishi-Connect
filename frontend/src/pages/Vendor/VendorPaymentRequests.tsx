import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';

interface PaymentMethod {
    _id: string;
    type: 'bank' | 'esewa' | 'khalti' | 'other';
    label: string;
    holderName: string;
    accountNumber?: string;
    bankName?: string;
    branchName?: string;
    phoneNumber?: string;
    additionalInfo?: string;
}

interface WithdrawalRequest {
    _id: string;
    amount: number;
    commission?: number;
    status: 'pending' | 'completed' | 'rejected' | 'cancelled';
    requestedAt: string;
    completedAt?: string;
    rejectionReason?: string;
    createdAt: string;
    paymentMethod?: {
        type: string;
        label: string;
        holderName: string;
        accountNumber?: string;
        bankName?: string;
        phoneNumber?: string;
    };
}

interface FinancialStats {
    totalEarned: number;
    pendingEarnings: number;
    withdrawalAmount: number;
}

const typeIcons: Record<string, string> = { bank: '🏦', esewa: '💚', khalti: '💜', other: '💳' };

const VendorPaymentRequests: React.FC = () => {
    const [requests, setRequests] = useState<WithdrawalRequest[]>([]);
    const [stats, setStats] = useState<FinancialStats | null>(null);
    const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
    const [selectedMethodId, setSelectedMethodId] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [amount, setAmount] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [successMsg, setSuccessMsg] = useState('');

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const [reqRes, statsRes, meRes] = await Promise.all([
                api.get('/withdrawals/my?type=vendor'),
                api.get('/vendor/stats'),
                api.get('/auth/me'),
            ]);
            if (reqRes.data.success) setRequests(reqRes.data.data);
            if (statsRes.data.success) {
                const d = statsRes.data.data;
                setStats({
                    totalEarned: d.totalEarned,
                    pendingEarnings: d.pendingEarnings,
                    withdrawalAmount: d.withdrawalAmount,
                });
            }
            if (meRes.data.success) {
                const methods: PaymentMethod[] = meRes.data.data.paymentMethods || [];
                setPaymentMethods(methods);
                if (methods.length > 0 && !selectedMethodId) {
                    setSelectedMethodId(methods[0]._id);
                }
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to fetch data');
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!amount || Number(amount) <= 0) {
            setError('Enter a valid amount');
            return;
        }
        if (Number(amount) < 500) {
            setError('Minimum amount to withdraw is 500');
            return;
        }
        if (stats && Number(amount) * 1.005 > stats.withdrawalAmount) {
            setError(`Insufficient balance. A 0.5% processing fee (Rs. ${(Number(amount) * 0.005).toFixed(2)}) will be deducted, requiring Rs. ${(Number(amount) * 1.005).toFixed(2)} total.`);
            return;
        }
        if (!selectedMethodId) {
            setError('Please select a payment method');
            return;
        }
        setSubmitting(true);
        setError('');
        setSuccessMsg('');
        try {
            const response = await api.post('/withdrawals', {
                amount: Number(amount),
                type: 'vendor',
                paymentMethodId: selectedMethodId,
            });
            if (response.data.success) {
                setSuccessMsg('Withdrawal request submitted successfully!');
                setAmount('');
                fetchData();
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to submit request');
        } finally {
            setSubmitting(false);
        }
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const handleCancel = async (id: string) => {
        if (!window.confirm('Are you sure you want to cancel this withdrawal request?')) return;

        try {
            const response = await api.put(`/withdrawals/${id}/cancel`);
            if (response.data.success) {
                setSuccessMsg('Withdrawal request cancelled successfully.');
                fetchData();
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to cancel request');
        }
    };

    const getStatusClass = (status: string) => {
        if (status === 'completed') return 'bg-green-50 text-green-700 border border-green-200';
        if (status === 'rejected') return 'bg-red-50 text-red-700 border border-red-200';
        if (status === 'cancelled') return 'bg-gray-100 text-gray-700 border border-gray-300';
        return 'bg-yellow-50 text-yellow-700 border border-yellow-200';
    };

    if (loading) {
        return <div className="p-8 text-center text-gray-600">Loading...</div>;
    }

    return (
        <div className="p-8">
            <h1 className="text-2xl font-bold text-gray-800 mb-2">Payment Requests</h1>
            <p className="text-gray-500 mb-6">Manage your earnings and withdrawal requests.</p>

            {/* Financial Overview */}
            {stats && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                    <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                        <h3 className="text-gray-500 text-sm font-medium mb-2">Total Earned</h3>
                        <p className="text-2xl font-bold text-gray-800">NRS {stats.totalEarned.toLocaleString()}</p>
                        <p className="text-xs text-gray-500 mt-1">Total amount successfully withdrawn</p>
                    </div>
                    <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                        <h3 className="text-gray-500 text-sm font-medium mb-2">Pending (Undelivered)</h3>
                        <p className="text-2xl font-bold text-yellow-600">NRS {stats.pendingEarnings.toLocaleString()}</p>
                        <p className="text-xs text-gray-500 mt-1">Available after order delivery</p>
                    </div>
                    <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
                        <h3 className="text-gray-500 text-sm font-medium mb-2">Withdrawable</h3>
                        <p className="text-2xl font-bold text-green-600">NRS {stats.withdrawalAmount.toLocaleString()}</p>
                    </div>
                </div>
            )}

            {/* Request Form */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6 mb-8">
                <h2 className="text-lg font-bold text-gray-800 mb-4">Request Withdrawal</h2>

                {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg mb-4 text-sm">{error}</div>
                )}
                {successMsg && (
                    <div className="bg-green-50 border border-green-200 text-green-700 p-3 rounded-lg mb-4 text-sm">{successMsg}</div>
                )}

                {paymentMethods.length === 0 ? (
                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-sm text-yellow-800">
                        <p className="font-medium mb-1">No payment methods saved</p>
                        <p>
                            You need to add a payment method (bank account, eSewa, Khalti) before requesting a withdrawal.{' '}
                            <Link to="/profile" className="underline font-semibold hover:text-yellow-900">
                                Go to Profile &rarr;
                            </Link>
                        </p>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-5">
                        {/* Payment method selector */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Pay to (select payment method)
                            </label>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {paymentMethods.map(m => (
                                    <div
                                        key={m._id}
                                        onClick={() => setSelectedMethodId(m._id)}
                                        className={`flex items-start gap-3 p-3 border rounded-lg cursor-pointer transition-colors ${selectedMethodId === m._id ? 'border-[#2d5016] bg-green-50' : 'border-gray-200 hover:border-gray-300'}`}
                                    >
                                        <input
                                            type="radio"
                                            name="paymentMethod"
                                            checked={selectedMethodId === m._id}
                                            onChange={() => setSelectedMethodId(m._id)}
                                            className="mt-0.5 text-[#2d5016]"
                                        />
                                        <div className="min-w-0">
                                            <p className="font-medium text-gray-800 text-sm">
                                                {typeIcons[m.type] || '💳'} {m.label}
                                            </p>
                                            <p className="text-xs text-gray-500 capitalize">{m.type} · {m.holderName}</p>
                                            {m.accountNumber && <p className="text-xs text-gray-400">Acc: {m.accountNumber}</p>}
                                            {m.bankName && <p className="text-xs text-gray-400">{m.bankName}</p>}
                                            {m.phoneNumber && <p className="text-xs text-gray-400">Phone: {m.phoneNumber}</p>}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Amount row */}
                        <div className="flex gap-4 items-end">
                            <div className="flex-1">
                                <label htmlFor="withdrawal-amount" className="block text-sm font-medium text-gray-700 mb-1">Amount (NRS)</label>
                                <input
                                    id="withdrawal-amount"
                                    type="number"
                                    value={amount}
                                    onChange={e => setAmount(e.target.value)}
                                    className="w-full p-2 border rounded-lg"
                                    placeholder="Min. NRS 500"
                                    min="500"
                                    max={stats ? Math.floor(stats.withdrawalAmount / 1.005) : undefined}
                                />
                                {amount && Number(amount) > 0 && (
                                    <p className="text-xs text-gray-500 mt-1">
                                        Processing fee (0.5%): Rs. {(Number(amount) * 0.005).toFixed(2)} — Total deducted from balance: Rs. {(Number(amount) * 1.005).toFixed(2)}
                                    </p>
                                )}
                            </div>
                            {stats && stats.withdrawalAmount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setAmount(String(Math.floor(stats.withdrawalAmount / 1.005)))}
                                    className="px-3 py-2 text-sm text-[#2d5016] border border-[#2d5016] rounded-lg hover:bg-green-50"
                                >
                                    Max
                                </button>
                            )}
                            <button
                                type="submit"
                                disabled={submitting || !amount || Number(amount) <= 0 || !selectedMethodId}
                                className="px-6 py-2 bg-[#2d5016] text-white rounded-lg hover:bg-[#3d6b1f] disabled:opacity-50 font-medium"
                            >
                                {submitting ? 'Submitting...' : 'Request'}
                            </button>
                        </div>
                    </form>
                )}
            </div>

            {/* Request History */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
                <h2 className="text-lg font-bold text-gray-800 mb-4">Withdrawal History</h2>
                {requests.length === 0 ? (
                    <p className="text-gray-500 text-center py-8">No withdrawal requests yet.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="min-w-full text-sm">
                            <thead>
                                <tr className="border-b border-gray-100">
                                    <th className="text-left py-3 font-medium text-gray-500">Date</th>
                                    <th className="text-left py-3 font-medium text-gray-500">Amount</th>
                                    <th className="text-left py-3 font-medium text-gray-500">Payment To</th>
                                    <th className="text-left py-3 font-medium text-gray-500">Status</th>
                                    <th className="text-left py-3 font-medium text-gray-500">Details</th>
                                </tr>
                            </thead>
                            <tbody>
                                {requests.map(req => (
                                    <tr key={req._id} className="border-b border-gray-50 last:border-none">
                                        <td className="py-3 text-gray-500">{formatDate(req.createdAt)}</td>
                                        <td className="py-3 text-gray-900 font-medium">
                                            NRS {req.amount.toLocaleString()}
                                            {(req.commission ?? 0) > 0 && (
                                                <span className="block text-xs text-gray-400">+{(req.commission ?? 0).toFixed(2)} fee</span>
                                            )}
                                        </td>
                                        <td className="py-3 text-gray-600 text-xs">
                                            {req.paymentMethod ? (
                                                <div>
                                                    <p className="font-medium text-gray-700">{typeIcons[req.paymentMethod.type] || '💳'} {req.paymentMethod.label}</p>
                                                    <p className="text-gray-400">{req.paymentMethod.holderName}</p>
                                                    {req.paymentMethod.accountNumber && <p className="text-gray-400">Acc: {req.paymentMethod.accountNumber}</p>}
                                                    {req.paymentMethod.phoneNumber && <p className="text-gray-400">Phone: {req.paymentMethod.phoneNumber}</p>}
                                                </div>
                                            ) : (
                                                <span className="text-gray-400">—</span>
                                            )}
                                        </td>
                                        <td className="py-3">
                                            <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusClass(req.status)}`}>
                                                {req.status}
                                            </span>
                                        </td>
                                        <td className="py-3 text-gray-500 text-xs">
                                            {req.status === 'completed' && req.completedAt && `Completed ${formatDate(req.completedAt)}`}
                                            {req.status === 'rejected' && req.rejectionReason && `Reason: ${req.rejectionReason}`}
                                            {req.status === 'cancelled' && 'Cancelled by you'}
                                            {req.status === 'pending' && (
                                                <div className="flex items-center gap-2">
                                                    <span>Awaiting admin approval</span>
                                                    <button
                                                        onClick={() => handleCancel(req._id)}
                                                        className="ml-auto flex items-center gap-1 px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 rounded-lg text-xs font-semibold transition-colors duration-200"
                                                    >
                                                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                                        </svg>
                                                        Cancel
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};

export default VendorPaymentRequests;

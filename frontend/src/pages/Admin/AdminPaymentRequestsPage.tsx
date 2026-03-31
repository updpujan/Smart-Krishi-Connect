import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';

// ── Types ──────────────────────────────────────────────────────────────────────
interface WithdrawalRequest {
    _id: string;
    consultant: {
        _id: string;
        name: string;
        email: string;
        avatar?: string;
        organizationName?: string;
        phone?: string;
    };
    amount: number;
    type?: 'expert' | 'vendor';
    status: 'pending' | 'completed' | 'rejected';
    requestedAt: string;
    completedAt?: string;
    completedBy?: { _id: string; name: string; email: string };
    rejectionReason?: string;
    createdAt: string;
    paymentMethod?: {
        type: string;
        label: string;
        holderName: string;
        accountNumber?: string;
        bankName?: string;
        branchName?: string;
        phoneNumber?: string;
        additionalInfo?: string;
    };
}

interface RefundRequest {
    _id: string;
    user: { _id: string; name: string; email: string; avatar?: string; phone?: string };
    expert: { _id: string; name: string; email: string; avatar?: string };
    package: { _id: string; title: string; price: number } | null;
    booking: {
        _id: string;
        selectedDate: string;
        startTime: string;
        endTime: string;
        amountPaid: number;
    } | null;
    amount: number;
    reason: string;
    type: 'meeting_cancelled' | 'meeting_missed';
    status: 'pending' | 'completed' | 'rejected';
    createdBy?: { _id: string; name: string };
    completedBy?: { _id: string; name: string };
    completedAt?: string;
    rejectionReason?: string;
    notes?: string;
    createdAt: string;
}

interface ProductRefundRequest {
    _id: string;
    order: { _id: string; orderId: string; totalAmount: number; paymentMethod: string; orderStatus: string };
    product: { _id: string; name: string; images: string[]; price: number; serviceCharge?: number; finalPrice?: number };
    buyer: { _id: string; name: string; email: string; phone?: string };
    seller: { _id: string; name: string; email: string; organizationName?: string };
    amount: number;
    reason: string;
    proofImage?: string;
    status: 'pending' | 'processing' | 'approved' | 'rejected';
    adminNote?: string;
    reviewedBy?: { _id: string; name: string };
    reviewedAt?: string;
    createdAt: string;
}

type TabType = 'withdrawals' | 'refunds' | 'productRefunds';

interface ActionModalData {
    open: boolean;
    type: 'withdrawal' | 'refund' | 'productRefund';
    id: string;
    action: 'completed' | 'rejected';
    amount: number;
    name: string;
}

// ── ActionModal sub-component (native <dialog>) ───────────────────────────────
const ActionModal: React.FC<{
    actionModal: ActionModalData;
    processing: boolean;
    rejectionReason: string;
    actionNotes: string;
    onRejectionReasonChange: (v: string) => void;
    onActionNotesChange: (v: string) => void;
    onClose: () => void;
    onConfirm: () => void;
}> = ({ actionModal, processing, rejectionReason, actionNotes, onRejectionReasonChange, onActionNotesChange, onClose, onConfirm }) => {
    const getButtonLabel = () => {
        if (processing) return 'Processing…';
        return actionModal.action === 'completed' ? 'Confirm Approval' : 'Confirm Rejection';
    };

    return (
        <div className="fixed inset-0 z-[60] overflow-y-auto bg-black/70 p-3 sm:p-4" onClick={onClose}>
        <div className="flex min-h-full items-center justify-center">
        <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-gray-200 bg-white p-0 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
        >
            <div className={`rounded-t-2xl px-4 py-4 sm:px-6 ${actionModal.action === 'completed' ? 'bg-green-50' : 'bg-red-50'}`}>
                <h3 className={`text-lg font-bold ${actionModal.action === 'completed' ? 'text-green-800' : 'text-red-800'}`}>
                    {actionModal.action === 'completed' ? 'Approve' : 'Reject'} {actionModal.type === 'withdrawal' ? 'Withdrawal' : actionModal.type === 'productRefund' ? 'Product Refund' : 'Refund'}
                </h3>
                <p className="mt-1 text-sm leading-6 text-gray-600">
                    {actionModal.action === 'completed'
                        ? `Confirm that the payment of NRS ${actionModal.amount.toLocaleString()} has been sent to ${actionModal.name}.`
                        : `Are you sure you want to reject this ${actionModal.type} request?`}
                </p>
            </div>

            <div className="space-y-4 px-4 py-4 sm:px-6 sm:py-5">
                <div className="flex flex-col gap-2 rounded-lg bg-gray-50 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-sm leading-6 text-gray-600">{actionModal.name}</span>
                    <span className="font-bold text-gray-800">NRS {actionModal.amount.toLocaleString()}</span>
                </div>

                {actionModal.action === 'rejected' && (
                    <div>
                        <label htmlFor="rejection-reason" className="block text-sm font-medium text-gray-700 mb-1">Rejection Reason</label>
                        <textarea
                            id="rejection-reason"
                            value={rejectionReason}
                            onChange={(e) => onRejectionReasonChange(e.target.value)}
                            placeholder="Enter the reason for rejection..."
                            className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2.5 text-sm leading-6 focus:outline-none focus:ring-2 focus:ring-red-400"
                            rows={3}
                        />
                    </div>
                )}

                {(actionModal.type === 'refund' || actionModal.type === 'productRefund') && (
                    <div>
                        <label htmlFor="action-notes" className="block text-sm font-medium text-gray-700 mb-1">Notes (optional)</label>
                        <textarea
                            id="action-notes"
                            value={actionNotes}
                            onChange={(e) => onActionNotesChange(e.target.value)}
                            placeholder="Internal notes..."
                            className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2.5 text-sm leading-6 focus:outline-none focus:ring-2 focus:ring-[#2d5016]"
                            rows={2}
                        />
                    </div>
                )}
            </div>

            <div className="flex flex-col-reverse gap-3 border-t px-4 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6">
                <button
                    onClick={onClose}
                    disabled={processing}
                    autoFocus
                    className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 font-medium disabled:opacity-50"
                >
                    Cancel
                </button>
                <button
                    onClick={onConfirm}
                    disabled={processing || (actionModal.action === 'rejected' && !rejectionReason.trim())}
                    className={`px-5 py-2 text-sm text-white font-medium rounded-lg disabled:opacity-50 transition-colors ${actionModal.action === 'completed'
                        ? 'bg-green-600 hover:bg-green-700'
                        : 'bg-red-600 hover:bg-red-700'
                        }`}
                >
                    {processing && (
                        <svg className="animate-spin w-4 h-4 inline mr-2" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                    )}
                    {getButtonLabel()}
                </button>
            </div>
        </div>
        </div>
        </div>
    );
};

// ── Component ──────────────────────────────────────────────────────────────────
const AdminPaymentRequestsPage: React.FC = () => {
    const [tab, setTab] = useState<TabType>('withdrawals');
    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
    const [refunds, setRefunds] = useState<RefundRequest[]>([]);
    const [productRefunds, setProductRefunds] = useState<ProductRefundRequest[]>([]);
    const [counts, setCounts] = useState({ pendingWithdrawals: 0, pendingRefunds: 0, pendingProductRefunds: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    // Action modal state
    const [actionModal, setActionModal] = useState<ActionModalData | null>(null);
    const [rejectionReason, setRejectionReason] = useState('');
    const [actionNotes, setActionNotes] = useState('');
    const [processing, setProcessing] = useState(false);

    // Product refund detail modal
    const [selectedProductRefund, setSelectedProductRefund] = useState<ProductRefundRequest | null>(null);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            setError('');
            const params: any = {};
            if (statusFilter !== 'all') params.status = statusFilter;
            const res = await api.get('/admin/payment-requests', { params });
            if (res.data.success) {
                setWithdrawals(res.data.data.withdrawals || []);
                setRefunds(res.data.data.refunds || []);
                setCounts(res.data.data.counts || { pendingWithdrawals: 0, pendingRefunds: 0 });
            }

            // Fetch product refund requests
            try {
                const productRefundsRes = await api.get('/products/admin/refund-requests');
                if (productRefundsRes.data.success) {
                    setProductRefunds(productRefundsRes.data.data || []);
                }
            } catch (err) {
                console.error('Failed to fetch product refund requests');
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to fetch payment requests');
        } finally {
            setLoading(false);
        }
    }, [statusFilter]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // Auto-clear success message
    useEffect(() => {
        if (successMsg) {
            const t = setTimeout(() => setSuccessMsg(''), 4000);
            return () => clearTimeout(t);
        }
    }, [successMsg]);

    const handleProcessWithdrawal = async (id: string) => {
        if (!window.confirm('Are you sure you want to mark this withdrawal as paid?')) return;
        setProcessing(true);
        try {
            await api.put(`/withdrawals/${id}`, { status: 'completed' });
            setSuccessMsg('Withdrawal request paid successfully');
            fetchData();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to process withdrawal');
        } finally {
            setProcessing(false);
        }
    };

    const handleProcessRefund = async () => {
        if (!actionModal) return;
        setProcessing(true);
        try {
            const body: any = { status: actionModal.action };
            if (actionModal.action === 'rejected' && rejectionReason) {
                body.rejectionReason = rejectionReason;
            }
            if (actionNotes) body.notes = actionNotes;
            await api.put(`/admin/payment-requests/refunds/${actionModal.id}`, body);
            setSuccessMsg(`Refund request ${actionModal.action} successfully`);
            setActionModal(null);
            setRejectionReason('');
            setActionNotes('');
            fetchData();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to process refund');
        } finally {
            setProcessing(false);
        }
    };

    const handleProcessProductRefund = async () => {
        if (!actionModal) return;
        setProcessing(true);
        try {
            const body: any = { status: actionModal.action === 'completed' ? 'approved' : 'rejected' };
            if (actionModal.action === 'rejected' && rejectionReason) {
                body.adminNote = rejectionReason;
            }
            if (actionNotes) body.adminNote = actionNotes;
            await api.put(`/products/admin/refund-requests/${actionModal.id}`, body);
            setSuccessMsg(`Product refund request ${actionModal.action === 'completed' ? 'approved' : 'rejected'} successfully`);
            setActionModal(null);
            setRejectionReason('');
            setActionNotes('');
            setSelectedProductRefund(null);
            fetchData();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to process product refund');
        } finally {
            setProcessing(false);
        }
    };

    const handleMarkProcessing = async (id: string) => {
        setProcessing(true);
        try {
            await api.put(`/products/admin/refund-requests/${id}`, { status: 'processing' });
            setSuccessMsg('Refund request marked as processing – product pickup initiated');
            setSelectedProductRefund(null);
            fetchData();
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to update status');
        } finally {
            setProcessing(false);
        }
    };

    const formatDate = (d: string) =>
        new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    const statusBadge = (status: string) => {
        switch (status) {
            case 'pending':
                return 'bg-yellow-100 text-yellow-800';
            case 'processing':
                return 'bg-blue-100 text-blue-800';
            case 'completed':
            case 'approved':
                return 'bg-green-100 text-green-800';
            case 'rejected':
                return 'bg-red-100 text-red-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    };

    const typeBadge = (type: string) => {
        switch (type) {
            case 'meeting_cancelled':
                return 'bg-orange-100 text-orange-800';
            case 'meeting_missed':
                return 'bg-red-100 text-red-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    };

    // ── Loading ────────────────────────────────────────────────────────────────
    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-[#2d5016] border-t-transparent"></div>
            </div>
        );
    }

    return (
        <div className="page-shell-wide space-y-6">
            {/* Header */}
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-800 sm:text-3xl">Payment Requests</h1>
                <p className="text-gray-500 mt-1">Manage withdrawal requests, consultation refund requests, and product refund requests.</p>
            </div>

            {/* Alerts */}
            {error && (
                <div className="mb-4 flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700 sm:flex-row sm:items-center sm:justify-between">
                    <span>{error}</span>
                    <button onClick={() => setError('')} className="text-red-500 hover:text-red-700 text-lg font-bold ml-4">&times;</button>
                </div>
            )}
            {successMsg && (
                <div className="mb-4 flex flex-col gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-green-700 sm:flex-row sm:items-center sm:justify-between">
                    <span>✓ {successMsg}</span>
                    <button onClick={() => setSuccessMsg('')} className="text-green-500 hover:text-green-700 text-lg font-bold ml-4">&times;</button>
                </div>
            )}

            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Total Withdrawals</p>
                            <p className="text-2xl font-bold text-gray-800 mt-1">{withdrawals.length}</p>
                        </div>
                        <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center">
                            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </div>
                    </div>
                </div>
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Pending Withdrawals</p>
                            <p className="text-2xl font-bold text-yellow-600 mt-1">{counts.pendingWithdrawals}</p>
                        </div>
                        <div className="w-12 h-12 rounded-full bg-yellow-50 flex items-center justify-center">
                            <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </div>
                    </div>
                </div>
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Total Refunds</p>
                            <p className="text-2xl font-bold text-gray-800 mt-1">{refunds.length}</p>
                        </div>
                        <div className="w-12 h-12 rounded-full bg-purple-50 flex items-center justify-center">
                            <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                            </svg>
                        </div>
                    </div>
                </div>
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Pending Refunds</p>
                            <p className="text-2xl font-bold text-orange-600 mt-1">{counts.pendingRefunds}</p>
                        </div>
                        <div className="w-12 h-12 rounded-full bg-orange-50 flex items-center justify-center">
                            <svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
                            </svg>
                        </div>
                    </div>
                </div>
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-gray-500 font-medium">Product Refunds</p>
                            <p className="text-2xl font-bold text-red-600 mt-1">{productRefunds.filter(r => r.status === 'pending' || r.status === 'processing').length}</p>
                        </div>
                        <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center">
                            <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 15v-1a4 4 0 00-4-4H8m0 0l3 3m-3-3l3-3m9 14V5a2 2 0 00-2-2H6a2 2 0 00-2 2v16l4-2 4 2 4-2 4 2z" />
                            </svg>
                        </div>
                    </div>
                </div>
            </div>

            {/* Tab Bar + Filter */}
            <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="w-full overflow-x-auto">
                    <div className="flex min-w-max rounded-lg bg-gray-100 p-1">
                    <button
                        onClick={() => setTab('withdrawals')}
                        className={`whitespace-nowrap px-5 py-2 rounded-md text-sm font-medium transition-colors ${tab === 'withdrawals'
                            ? 'bg-white text-[#2d5016] shadow-sm'
                            : 'text-gray-500 hover:text-gray-700'
                            }`}
                    >
                        Withdrawals
                        {counts.pendingWithdrawals > 0 && (
                            <span className="ml-2 bg-yellow-500 text-white text-xs px-2 py-0.5 rounded-full">
                                {counts.pendingWithdrawals}
                            </span>
                        )}
                    </button>
                    <button
                        onClick={() => setTab('refunds')}
                        className={`whitespace-nowrap px-5 py-2 rounded-md text-sm font-medium transition-colors ${tab === 'refunds'
                            ? 'bg-white text-[#2d5016] shadow-sm'
                            : 'text-gray-500 hover:text-gray-700'
                            }`}
                    >
                        Refunds
                        {counts.pendingRefunds > 0 && (
                            <span className="ml-2 bg-orange-500 text-white text-xs px-2 py-0.5 rounded-full">
                                {counts.pendingRefunds}
                            </span>
                        )}
                    </button>
                    <button
                        onClick={() => setTab('productRefunds')}
                        className={`whitespace-nowrap px-5 py-2 rounded-md text-sm font-medium transition-colors ${tab === 'productRefunds'
                            ? 'bg-white text-[#2d5016] shadow-sm'
                            : 'text-gray-500 hover:text-gray-700'
                            }`}
                    >
                        Product Refunds
                        {productRefunds.filter(r => r.status === 'pending' || r.status === 'processing').length > 0 && (
                            <span className="ml-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                                {productRefunds.filter(r => r.status === 'pending' || r.status === 'processing').length}
                            </span>
                        )}
                    </button>
                    </div>
                </div>
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016] bg-white"
                    >
                        <option value="all">All Statuses</option>
                        <option value="pending">Pending</option>
                        <option value="completed">Completed</option>
                        <option value="rejected">Rejected</option>
                    </select>
                    <button
                        onClick={fetchData}
                        className="px-4 py-2 bg-[#2d5016] text-white rounded-lg hover:bg-[#1e3a0f] transition-colors text-sm"
                    >
                        Refresh
                    </button>
                </div>
            </div>

            {/* ── Withdrawals Tab ─────────────────────────────────────────────── */}
            {tab === 'withdrawals' && (
                <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                    <p className="px-4 pt-3 text-xs text-gray-500 sm:hidden">Swipe sideways to see all columns.</p>
                    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                        <table className="w-full min-w-[800px]">
                            <thead>
                                <tr className="bg-gray-50 border-b">
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Date</th>
                                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Type</th>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Consultant</th>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Payment Method</th>
                                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Amount</th>
                                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Status</th>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Processed By</th>
                                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {withdrawals.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="px-4 py-12 text-center text-gray-400">
                                            <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                                            </svg>
                                            No withdrawal requests found
                                        </td>
                                    </tr>
                                ) : (
                                    withdrawals.map((w) => (
                                        <tr key={w._id} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-4 py-4 text-sm text-gray-600">
                                                <div>{formatDate(w.requestedAt || w.createdAt)}</div>
                                                {w.completedAt && (
                                                    <div className="text-xs text-gray-400 mt-0.5">
                                                        Processed: {formatDate(w.completedAt)}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                <span className={`px-2 py-1 rounded-full text-xs font-semibold ${w.type === 'vendor' ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800'}`}>
                                                    {w.type === 'vendor' ? 'Vendor' : 'Expert'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-9 h-9 rounded-full bg-[#2d5016] text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
                                                        {w.consultant?.name?.charAt(0)?.toUpperCase() || '?'}
                                                    </div>
                                                    <div>
                                                        <p className="font-medium text-gray-800 text-sm">{w.consultant?.name || 'Unknown'}</p>
                                                        <p className="text-xs text-gray-500">{w.consultant?.email || ''}</p>
                                                        {w.consultant?.phone && (
                                                            <p className="text-xs text-gray-400">{w.consultant.phone}</p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-4 text-sm">
                                                {w.paymentMethod ? (
                                                    <div className="text-xs">
                                                        <p className="font-semibold text-gray-800 capitalize">
                                                            {w.paymentMethod.type === 'bank' ? '🏦' : w.paymentMethod.type === 'esewa' ? '💚' : w.paymentMethod.type === 'khalti' ? '💜' : '💳'}{' '}
                                                            {w.paymentMethod.label}
                                                        </p>
                                                        <p className="text-gray-500">{w.paymentMethod.holderName}</p>
                                                        {w.paymentMethod.accountNumber && (
                                                            <p className="text-gray-400">Acc: {w.paymentMethod.accountNumber}</p>
                                                        )}
                                                        {w.paymentMethod.bankName && (
                                                            <p className="text-gray-400">{w.paymentMethod.bankName}</p>
                                                        )}
                                                        {w.paymentMethod.branchName && (
                                                            <p className="text-gray-400">{w.paymentMethod.branchName}</p>
                                                        )}
                                                        {w.paymentMethod.phoneNumber && (
                                                            <p className="text-gray-400">Phone: {w.paymentMethod.phoneNumber}</p>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-gray-400">Not specified</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-4 text-right">
                                                <span className="text-lg font-semibold text-gray-800">
                                                    NRS {w.amount.toLocaleString()}
                                                </span>
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                <span className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${statusBadge(w.status)}`}>
                                                    {w.status}
                                                </span>
                                                {w.status === 'rejected' && w.rejectionReason && (
                                                    <p className="text-xs text-red-500 mt-1 max-w-[160px] mx-auto truncate" title={w.rejectionReason}>
                                                        {w.rejectionReason}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-4 text-sm text-gray-500">
                                                {w.completedBy ? w.completedBy.name : '—'}
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                {w.status === 'pending' ? (
                                                    <div className="flex items-center justify-center gap-2">
                                                        <button
                                                            onClick={() => handleProcessWithdrawal(w._id)}
                                                            disabled={processing}
                                                            className="px-4 py-1.5 bg-[#2d5016] text-white text-xs rounded-lg hover:bg-[#3d6b1f] transition-colors font-medium disabled:opacity-50"
                                                        >
                                                            Pay
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-gray-400">Processed</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ── Refunds Tab ─────────────────────────────────────────────────── */}
            {tab === 'refunds' && (
                <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                    <p className="px-4 pt-3 text-xs text-gray-500 sm:hidden">Swipe sideways to see all columns.</p>
                    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                        <table className="w-full min-w-[900px]">
                            <thead>
                                <tr className="bg-gray-50 border-b">
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Date</th>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Customer</th>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Expert</th>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Package / Booking</th>
                                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Type</th>
                                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Amount</th>
                                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Status</th>
                                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {refunds.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="px-4 py-12 text-center text-gray-400">
                                            <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                                            </svg>
                                            No refund requests found
                                        </td>
                                    </tr>
                                ) : (
                                    refunds.map((r) => (
                                        <tr key={r._id} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-4 py-4 text-sm text-gray-600">
                                                <div>{formatDate(r.createdAt)}</div>
                                                {r.completedAt && (
                                                    <div className="text-xs text-gray-400 mt-0.5">
                                                        Processed: {formatDate(r.completedAt)}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-4">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
                                                        {r.user?.name?.charAt(0)?.toUpperCase() || '?'}
                                                    </div>
                                                    <div>
                                                        <p className="font-medium text-gray-800 text-sm">{r.user?.name || 'Unknown'}</p>
                                                        <p className="text-xs text-gray-500">{r.user?.email}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-4">
                                                <p className="font-medium text-gray-800 text-sm">{r.expert?.name || 'Unknown'}</p>
                                                <p className="text-xs text-gray-500">{r.expert?.email}</p>
                                            </td>
                                            <td className="px-4 py-4 text-sm">
                                                <p className="font-medium text-gray-700">{r.package?.title || 'Deleted Package'}</p>
                                                {r.booking && (
                                                    <p className="text-xs text-gray-400 mt-0.5">
                                                        {formatDate(r.booking.selectedDate)} · {r.booking.startTime} – {r.booking.endTime}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${typeBadge(r.type)}`}>
                                                    {r.type === 'meeting_cancelled' ? 'Cancelled' : 'Missed'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-4 text-right">
                                                <span className="text-lg font-semibold text-gray-800">
                                                    NRS {r.amount.toLocaleString()}
                                                </span>
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                <span className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${statusBadge(r.status)}`}>
                                                    {r.status}
                                                </span>
                                                {r.status === 'rejected' && r.rejectionReason && (
                                                    <p className="text-xs text-red-500 mt-1 max-w-[140px] mx-auto truncate" title={r.rejectionReason}>
                                                        {r.rejectionReason}
                                                    </p>
                                                )}
                                                {r.notes && (
                                                    <p className="text-xs text-gray-400 mt-1 max-w-[140px] mx-auto truncate" title={r.notes}>
                                                        Note: {r.notes}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                {r.status === 'pending' ? (
                                                    <div className="flex items-center justify-center gap-2">
                                                        <button
                                                            onClick={() => setActionModal({
                                                                open: true, type: 'refund', id: r._id,
                                                                action: 'completed', amount: r.amount,
                                                                name: r.user?.name || 'Customer',
                                                            })}
                                                            className="px-3 py-1.5 bg-green-600 text-white text-xs rounded-lg hover:bg-green-700 transition-colors font-medium"
                                                        >
                                                            Approve
                                                        </button>
                                                        <button
                                                            onClick={() => setActionModal({
                                                                open: true, type: 'refund', id: r._id,
                                                                action: 'rejected', amount: r.amount,
                                                                name: r.user?.name || 'Customer',
                                                            })}
                                                            className="px-3 py-1.5 bg-red-600 text-white text-xs rounded-lg hover:bg-red-700 transition-colors font-medium"
                                                        >
                                                            Reject
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-gray-400">
                                                        {r.completedBy ? `By ${r.completedBy.name}` : 'Processed'}
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ── Product Refunds Tab ───────────────────────────────────────── */}
            {tab === 'productRefunds' && (
                <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                    <p className="px-4 pt-3 text-xs text-gray-500 sm:hidden">Swipe sideways to see all columns.</p>
                    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                        <table className="w-full min-w-[900px]">
                            <thead>
                                <tr className="bg-gray-50 border-b">
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Date</th>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Product</th>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Buyer</th>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Seller</th>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Order</th>
                                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Amount</th>
                                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {productRefunds.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="px-4 py-12 text-center text-gray-400">
                                            <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 15v-1a4 4 0 00-4-4H8m0 0l3 3m-3-3l3-3m9 14V5a2 2 0 00-2-2H6a2 2 0 00-2 2v16l4-2 4 2 4-2 4 2z" />
                                            </svg>
                                            No product refund requests found
                                        </td>
                                    </tr>
                                ) : (
                                    productRefunds.map((r) => (
                                        <tr
                                            key={r._id}
                                            className="hover:bg-gray-50 transition-colors cursor-pointer"
                                            onClick={() => setSelectedProductRefund(r)}
                                        >
                                            <td className="px-4 py-4 text-sm text-gray-600">
                                                {formatDate(r.createdAt)}
                                                {r.reviewedAt && (
                                                    <div className="text-xs text-gray-400 mt-0.5">
                                                        Reviewed: {formatDate(r.reviewedAt)}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-4">
                                                <div className="flex items-center gap-2">
                                                    <img
                                                        src={r.product?.images?.[0] ? `http://localhost:5000/${r.product.images[0]}` : 'https://via.placeholder.com/32'}
                                                        alt={r.product?.name}
                                                        className="w-8 h-8 rounded object-cover bg-gray-100"
                                                    />
                                                    <span className="text-sm font-medium text-gray-800">{r.product?.name || 'Unknown'}</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-4">
                                                <p className="text-sm font-medium text-gray-800">{r.buyer?.name || 'Unknown'}</p>
                                                <p className="text-xs text-gray-500">{r.buyer?.email}</p>
                                            </td>
                                            <td className="px-4 py-4">
                                                <p className="text-sm font-medium text-gray-800">{r.seller?.name || 'Unknown'}</p>
                                                <p className="text-xs text-gray-500">{r.seller?.organizationName || r.seller?.email}</p>
                                            </td>
                                            <td className="px-4 py-4 text-sm">
                                                <span className="font-mono text-gray-700">{r.order?.orderId || 'N/A'}</span>
                                            </td>
                                            <td className="px-4 py-4 text-right">
                                                <span className="text-lg font-semibold text-gray-800">Rs. {r.amount.toLocaleString()}</span>
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                <span className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${statusBadge(r.status)}`}>
                                                    {r.status === 'approved' ? 'accepted' : r.status}
                                                </span>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ── Product Refund Detail Modal ──────────────────────────────────── */}
            {selectedProductRefund && (
                <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-3 sm:p-4" onClick={() => setSelectedProductRefund(null)}>
                    <div className="flex min-h-full items-start justify-center sm:items-center">
                    <div className="max-h-[calc(100vh-1.5rem)] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl sm:max-h-[calc(100vh-2rem)]" onClick={(e) => e.stopPropagation()}>
                        {/* Modal Header */}
                        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-gray-100 bg-white px-4 py-4 sm:px-6">
                            <div>
                                <h3 className="text-lg font-bold text-gray-800">Product Refund Request</h3>
                                <p className="text-sm text-gray-500 mt-0.5">Submitted {formatDate(selectedProductRefund.createdAt)}</p>
                            </div>
                            <button
                                onClick={() => setSelectedProductRefund(null)}
                                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        <div className="space-y-5 px-4 py-5 sm:px-6">
                            {/* Status Badge */}
                            <div className="flex items-center gap-3">
                                <span className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${statusBadge(selectedProductRefund.status)}`}>
                                    {selectedProductRefund.status === 'approved' ? 'accepted' : selectedProductRefund.status}
                                </span>
                                {selectedProductRefund.reviewedBy && (
                                    <span className="text-xs text-gray-500">
                                        Reviewed by {selectedProductRefund.reviewedBy.name} on {formatDate(selectedProductRefund.reviewedAt || '')}
                                    </span>
                                )}
                            </div>

                            {/* Product Info */}
                            <div className="bg-gray-50 rounded-lg p-4">
                                <h4 className="text-xs font-semibold text-gray-500 uppercase mb-3">Product Details</h4>
                                <div className="flex flex-col gap-4 sm:flex-row">
                                    <img
                                        src={selectedProductRefund.product?.images?.[0] ? `http://localhost:5000/${selectedProductRefund.product.images[0]}` : 'https://via.placeholder.com/80'}
                                        alt={selectedProductRefund.product?.name}
                                        className="h-20 w-20 rounded-lg bg-gray-200 object-cover"
                                    />
                                    <div>
                                        <p className="font-semibold text-gray-800">{selectedProductRefund.product?.name || 'Unknown Product'}</p>
                                        <div className="mt-2 space-y-1">
                                            <p className="text-sm leading-6 text-gray-600">
                                                <span className="font-medium">Vendor Price: </span>
                                                <span>Rs. {selectedProductRefund.product?.price?.toLocaleString()}</span>
                                            </p>
                                            {selectedProductRefund.product?.serviceCharge ? (
                                                <>
                                                    <p className="text-sm leading-6 text-gray-600">
                                                        <span className="font-medium">Service Charge: </span>
                                                        <span>Rs. {selectedProductRefund.product.serviceCharge.toLocaleString()}</span>
                                                    </p>
                                                    <p className="text-sm font-semibold text-gray-800">
                                                        <span className="font-medium">Final Price (Paid by Customer): </span>
                                                        <span>Rs. {selectedProductRefund.product.finalPrice?.toLocaleString()}</span>
                                                    </p>
                                                </>
                                            ) : null}
                                        </div>
                                        <p className="text-sm text-gray-500 mt-2">Refund Amount: <span className="font-semibold text-gray-800">Rs. {selectedProductRefund.amount.toLocaleString()}</span></p>
                                    </div>
                                </div>
                            </div>

                            {/* Order Info */}
                            <div className="bg-gray-50 rounded-lg p-4">
                                <h4 className="text-xs font-semibold text-gray-500 uppercase mb-3">Order Details</h4>
                                <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                                    <div>
                                        <span className="text-gray-500">Order ID:</span>
                                        <span className="ml-2 font-mono font-medium text-gray-800">{selectedProductRefund.order?.orderId || 'N/A'}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Total Amount:</span>
                                        <span className="ml-2 font-medium text-gray-800">Rs. {selectedProductRefund.order?.totalAmount?.toLocaleString()}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Payment:</span>
                                        <span className="ml-2 font-medium text-gray-800 capitalize">{selectedProductRefund.order?.paymentMethod?.replace(/_/g, ' ')}</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Order Status:</span>
                                        <span className="ml-2 font-medium text-gray-800 capitalize">{selectedProductRefund.order?.orderStatus}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Buyer & Seller Info */}
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="bg-gray-50 rounded-lg p-4">
                                    <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2">Buyer</h4>
                                    <p className="font-medium text-gray-800 text-sm">{selectedProductRefund.buyer?.name}</p>
                                    <p className="text-xs text-gray-500">{selectedProductRefund.buyer?.email}</p>
                                    {selectedProductRefund.buyer?.phone && (
                                        <p className="text-xs text-gray-500">{selectedProductRefund.buyer.phone}</p>
                                    )}
                                </div>
                                <div className="bg-gray-50 rounded-lg p-4">
                                    <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2">Seller</h4>
                                    <p className="font-medium text-gray-800 text-sm">{selectedProductRefund.seller?.name}</p>
                                    <p className="text-xs text-gray-500">{selectedProductRefund.seller?.organizationName || selectedProductRefund.seller?.email}</p>
                                </div>
                            </div>

                            {/* Refund Reason */}
                            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                                <h4 className="text-xs font-semibold text-orange-700 uppercase mb-2">Reason for Refund</h4>
                                <p className="whitespace-pre-wrap text-sm leading-7 text-gray-800">{selectedProductRefund.reason}</p>
                            </div>

                            {/* Proof Image */}
                            {selectedProductRefund.proofImage && (
                                <div>
                                    <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2">Proof Image</h4>
                                    <img
                                        src={`http://localhost:5000/${selectedProductRefund.proofImage}`}
                                        alt="Refund proof"
                                        className="max-h-72 max-w-full rounded-lg border border-gray-200 object-contain cursor-pointer sm:max-h-80"
                                        onClick={() => window.open(`http://localhost:5000/${selectedProductRefund.proofImage}`, '_blank')}
                                    />
                                    <p className="text-xs text-gray-400 mt-1">Click image to open full size</p>
                                </div>
                            )}

                            {/* Admin Note (if already reviewed) */}
                            {selectedProductRefund.adminNote && (
                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                    <h4 className="text-xs font-semibold text-blue-700 uppercase mb-2">Admin Note</h4>
                                    <p className="text-sm leading-7 text-gray-800">{selectedProductRefund.adminNote}</p>
                                </div>
                            )}
                        </div>

                        {/* Modal Actions */}
                        <div className="sticky bottom-0 flex flex-col-reverse gap-3 border-t border-gray-100 bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6">
                            <button
                                onClick={() => setSelectedProductRefund(null)}
                                className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 font-medium"
                            >
                                Close
                            </button>
                            {selectedProductRefund.status === 'pending' && (
                                <>
                                    <button
                                        onClick={() => handleMarkProcessing(selectedProductRefund._id)}
                                        disabled={processing}
                                        className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50"
                                    >
                                        Mark as Processing
                                    </button>
                                    <button
                                        onClick={() => {
                                            setActionModal({
                                                open: true, type: 'productRefund', id: selectedProductRefund._id,
                                                action: 'rejected', amount: selectedProductRefund.amount,
                                                name: selectedProductRefund.buyer?.name || 'Customer',
                                            });
                                        }}
                                        className="px-4 py-2 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 transition-colors font-medium"
                                    >
                                        Reject
                                    </button>
                                    <button
                                        onClick={() => {
                                            setActionModal({
                                                open: true, type: 'productRefund', id: selectedProductRefund._id,
                                                action: 'completed', amount: selectedProductRefund.amount,
                                                name: selectedProductRefund.buyer?.name || 'Customer',
                                            });
                                        }}
                                        className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors font-medium"
                                    >
                                        Approve Refund
                                    </button>
                                </>
                            )}
                            {selectedProductRefund.status === 'processing' && (
                                <>
                                    <span className="text-xs text-blue-600 sm:mr-auto">Product pickup in progress</span>
                                    <button
                                        onClick={() => {
                                            setActionModal({
                                                open: true, type: 'productRefund', id: selectedProductRefund._id,
                                                action: 'rejected', amount: selectedProductRefund.amount,
                                                name: selectedProductRefund.buyer?.name || 'Customer',
                                            });
                                        }}
                                        className="px-4 py-2 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 transition-colors font-medium"
                                    >
                                        Reject
                                    </button>
                                    <button
                                        onClick={() => {
                                            setActionModal({
                                                open: true, type: 'productRefund', id: selectedProductRefund._id,
                                                action: 'completed', amount: selectedProductRefund.amount,
                                                name: selectedProductRefund.buyer?.name || 'Customer',
                                            });
                                        }}
                                        className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors font-medium"
                                    >
                                        Approve Refund
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                    </div>
                </div>
            )}

            {/* Total amounts footer */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                    <p className="text-sm text-gray-500 font-medium">Total Withdrawal Amount (Pending)</p>
                    <p className="text-2xl font-bold text-[#2d5016] mt-1">
                        NRS {withdrawals
                            .filter(w => w.status === 'pending')
                            .reduce((sum, w) => sum + w.amount, 0)
                            .toLocaleString()}
                    </p>
                </div>
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                    <p className="text-sm text-gray-500 font-medium">Total Refund Amount (Pending)</p>
                    <p className="text-2xl font-bold text-orange-600 mt-1">
                        NRS {refunds
                            .filter(r => r.status === 'pending')
                            .reduce((sum, r) => sum + r.amount, 0)
                            .toLocaleString()}
                    </p>
                </div>
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                    <p className="text-sm text-gray-500 font-medium">Total Product Refund Amount (Active)</p>
                    <p className="text-2xl font-bold text-red-600 mt-1">
                        Rs. {productRefunds
                            .filter(r => r.status === 'pending' || r.status === 'processing')
                            .reduce((sum, r) => sum + r.amount, 0)
                            .toLocaleString()}
                    </p>
                </div>
            </div>

            {/* ── Action Modal ────────────────────────────────────────────────── */}
            {actionModal && (
                <ActionModal
                    actionModal={actionModal}
                    processing={processing}
                    rejectionReason={rejectionReason}
                    actionNotes={actionNotes}
                    onRejectionReasonChange={setRejectionReason}
                    onActionNotesChange={setActionNotes}
                    onClose={() => { setActionModal(null); setRejectionReason(''); setActionNotes(''); }}
                    onConfirm={() => {
                        if (actionModal.type === 'refund') handleProcessRefund();
                        else if (actionModal.type === 'productRefund') handleProcessProductRefund();
                    }}
                />
            )}
        </div>
    );
};

export default AdminPaymentRequestsPage;

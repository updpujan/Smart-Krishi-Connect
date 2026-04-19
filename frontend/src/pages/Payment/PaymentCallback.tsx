import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../utils/api';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';

const PaymentCallback: React.FC = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
    const [message, setMessage] = useState('');
    const [paymentData, setPaymentData] = useState<any>(null);
    const hasShownToastRef = useRef(false);

    useEffect(() => {
        verifyPayment();
    }, []);

    useEffect(() => {
        if (status === 'loading' || !message || hasShownToastRef.current) {
            return;
        }

        hasShownToastRef.current = true;

        if (status === 'success') {
            showSuccessToast(message);
            return;
        }

        showErrorToast(message);
    }, [message, status]);

    const verifyPayment = async () => {
        try {
            // Get all query params from Khalti callback
            const pidx = searchParams.get('pidx');
            const paymentStatus = searchParams.get('status');
            const transaction_id = searchParams.get('transaction_id');
            const amount = searchParams.get('amount');
            const mobile = searchParams.get('mobile');
            const purchase_order_id = searchParams.get('purchase_order_id');
            const merchant_extra = searchParams.get('merchant_extra');

            // Handle canceled or failed payments
            if (paymentStatus === 'User canceled') {
                setStatus('error');
                setMessage('Payment was canceled. You can try again.');
                return;
            }

            if (paymentStatus === 'Expired') {
                setStatus('error');
                setMessage('Payment session expired. Please try again.');
                return;
            }

            if (!pidx) {
                setStatus('error');
                setMessage('Invalid payment callback. Missing payment identifier.');
                return;
            }

            // Call backend to verify and process payment
            const response = await api.get('/payments/verify', {
                params: {
                    pidx,
                    status: paymentStatus,
                    transaction_id,
                    amount,
                    mobile,
                    purchase_order_id,
                    merchant_extra,
                },
            });

            if (response.data.success) {
                setStatus('success');

                // Handle both response structures: {payment, booking, paymentType} and direct Payment object
                const data = response.data.data;
                const enrichedData = {
                    ...data,
                    // Ensure payment object exists and has required fields
                    payment: data.payment || data,
                    // Add fallback from query params if not in DB response
                    transactionId: data.payment?.transactionId || transaction_id || 'N/A',
                    amountPaid: data.payment?.amount ? (data.payment.amount / 100) : (amount ? parseInt(amount) / 100 : 0),
                };

                setPaymentData(enrichedData);

                if (data.paymentType === 'subscription' || data.paymentType === 'consultation') {
                    setMessage('Consultation activated successfully!');
                } else if (data.paymentType === 'product') {
                    setMessage('Order placed successfully!');
                } else {
                    setMessage('Payment successful!');
                }
            } else {
                setStatus('error');
                setMessage(response.data.message || 'Payment verification failed');
            }
        } catch (error: any) {
            setStatus('error');
            setMessage(error.response?.data?.message || 'Payment verification failed');
        }
    };

    const handleContinue = () => {
        if (paymentData?.paymentType === 'consultation' || paymentData?.paymentType === 'subscription') {
            navigate('/consultant/hub/packages');
        } else {
            navigate('/orders/history');
        }
    };

    const handleRetry = () => {
        if (paymentData?.paymentType === 'subscription') {
            navigate('/expert/packages');
        } else {
            navigate('/checkout');
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
            <div className="bg-white rounded-lg shadow-xl p-8 max-w-md w-full text-center">
                {status === 'loading' && (
                    <>
                        <div className="animate-spin rounded-full h-16 w-16 border-4 border-[#2d5016] border-t-transparent mx-auto mb-6"></div>
                        <h2 className="text-xl font-semibold text-gray-800 mb-2">Verifying Payment</h2>
                        <p className="text-gray-600">Please wait while we confirm your payment...</p>
                    </>
                )}

                {status === 'success' && (
                    <>
                        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                        <h2 className="text-2xl font-bold text-green-600 mb-2">Payment Successful!</h2>
                        <p className="text-gray-600 mb-6">{message}</p>

                        {paymentData && (
                            <div className="bg-gray-50 rounded-lg p-4 mb-6 text-left">
                                <p className="text-sm text-gray-500 mb-1">Transaction ID</p>
                                <p className="font-mono text-sm font-medium text-gray-800 mb-3 break-all">
                                    {paymentData.transactionId || paymentData.payment?.transactionId || paymentData._id || 'N/A'}
                                </p>
                                <p className="text-sm text-gray-500 mb-1">Amount Paid</p>
                                <p className="font-semibold text-[#2d5016]">
                                    Rs. {paymentData.amountPaid ? paymentData.amountPaid.toLocaleString() : (paymentData.payment?.amount ? (paymentData.payment.amount / 100).toLocaleString() : 'N/A')}
                                </p>
                            </div>
                        )}

                        <button
                            onClick={handleContinue}
                            className="w-full bg-[#2d5016] text-white py-3 rounded-lg font-medium hover:bg-[#1e3a0f] transition-colors"
                        >
                            {paymentData?.paymentType === 'subscription' ? 'View My Subscriptions' : 'View My Orders'}
                        </button>
                    </>
                )}

                {status === 'error' && (
                    <>
                        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </div>
                        <h2 className="text-2xl font-bold text-red-600 mb-2">Payment Failed</h2>
                        <p className="text-gray-600 mb-6">{message}</p>

                        <div className="space-y-3">
                            <button
                                onClick={handleRetry}
                                className="w-full bg-[#2d5016] text-white py-3 rounded-lg font-medium hover:bg-[#1e3a0f] transition-colors"
                            >
                                Try Again
                            </button>
                            <button
                                onClick={() => navigate('/')}
                                className="w-full bg-gray-100 text-gray-700 py-3 rounded-lg font-medium hover:bg-gray-200 transition-colors"
                            >
                                Go to Home
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default PaymentCallback;

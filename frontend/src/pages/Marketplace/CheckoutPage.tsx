import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import Message from '../../components/Message';

interface CartItem {
    product: {
        _id: string;
        name: string;
        price: number;
        seller: string;
        quantity: number;
    };
    quantity: number;
}

const CheckoutPage: React.FC = () => {
    const navigate = useNavigate();
    const { isAuthenticated, user } = useAuth();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [cartItems, setCartItems] = useState<CartItem[]>([]);
    const [totalAmount, setTotalAmount] = useState(0);

    const [formData, setFormData] = useState({
        fullName: user?.name || '',
        phone: user?.phone || '',
        addressLine1: user?.address || '',
        city: '',
        state: '',
        zipCode: '',
        country: 'Nepal',
    });

    const [paymentMethod, setPaymentMethod] = useState('khalti');

    useEffect(() => {
        if (isAuthenticated) {
            fetchCart();
        }
    }, [isAuthenticated]);

    const fetchCart = async () => {
        try {
            const response = await api.get('/cart');
            if (response.data.success) {
                setCartItems(response.data.data.items);
                const total = response.data.data.items.reduce((sum: number, item: any) => {
                    return sum + (item.product ? item.product.price * item.quantity : 0);
                }, 0);
                setTotalAmount(total);

                if (response.data.data.items.length === 0) {
                    navigate('/marketplace');
                }
            }
        } catch (err) {
            setError('Failed to fetch cart');
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            // Use Khalti payment
            if (paymentMethod === 'khalti') {
                const response = await api.post('/payments/initiate-product', {
                    shippingAddress: formData,
                });

                if (response.data.success && response.data.data.payment_url) {
                    // Redirect to Khalti payment page
                    window.location.href = response.data.data.payment_url;
                    return;
                } else {
                    setError('Failed to initiate payment');
                    setLoading(false);
                }
            } else {
                // Cash on Delivery
                const response = await api.post('/orders', {
                    shippingAddress: formData,
                    paymentMethod: 'cash_on_delivery',
                });

                if (response.data.success) {
                    navigate('/orders/history?status=success');
                }
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to place order');
            setLoading(false);
        }
    };

    if (!isAuthenticated) return null;

    return (
        <div className="max-w-7xl mx-auto p-4 md:p-8">
            <h1 className="text-3xl font-bold text-[#2d5016] mb-8">Checkout</h1>

            {error && <Message type="error" message={error} onClose={() => setError('')} />}

            <div className="flex flex-col lg:flex-row gap-8">
                {/* Shipping & Payment Form */}
                <div className="flex-1 space-y-8">
                    {/* Shipping Address */}
                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-800 mb-6">Shipping Address</h2>
                        <form id="checkout-form" onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                                <input
                                    type="text"
                                    name="fullName"
                                    value={formData.fullName}
                                    onChange={handleChange}
                                    required
                                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                                />
                            </div>
                            <div className="md:col-span-1">
                                <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                                <input
                                    type="text"
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    required
                                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                                />
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-gray-700 mb-1">Address Line 1</label>
                                <input
                                    type="text"
                                    name="addressLine1"
                                    value={formData.addressLine1}
                                    onChange={handleChange}
                                    required
                                    placeholder="Street address, house number"
                                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                                />
                            </div>
                            <div className="md:col-span-1">
                                <label className="block text-sm font-medium text-gray-700 mb-1">City</label>
                                <input
                                    type="text"
                                    name="city"
                                    value={formData.city}
                                    onChange={handleChange}
                                    required
                                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                                />
                            </div>
                            <div className="md:col-span-1">
                                <label className="block text-sm font-medium text-gray-700 mb-1">State / Province</label>
                                <input
                                    type="text"
                                    name="state"
                                    value={formData.state}
                                    onChange={handleChange}
                                    required
                                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                                />
                            </div>
                            <div className="md:col-span-1">
                                <label className="block text-sm font-medium text-gray-700 mb-1">Zip / Postal Code</label>
                                <input
                                    type="text"
                                    name="zipCode"
                                    value={formData.zipCode}
                                    onChange={handleChange}
                                    required
                                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                                />
                            </div>
                            <div className="md:col-span-1">
                                <label className="block text-sm font-medium text-gray-700 mb-1">Country</label>
                                <input
                                    type="text"
                                    name="country"
                                    value={formData.country}
                                    onChange={handleChange}
                                    required
                                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                                />
                            </div>
                        </form>
                    </div>

                    {/* Payment Method */}
                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-800 mb-6">Payment Method</h2>
                        <div className="space-y-4">
                            {/* Khalti Payment Option */}
                            <div
                                className={`p-4 border rounded-lg cursor-pointer flex items-center gap-3 ${paymentMethod === 'khalti' ? 'border-[#5C2D91] bg-purple-50' : 'border-gray-200'}`}
                                onClick={() => setPaymentMethod('khalti')}
                            >
                                <input
                                    type="radio"
                                    name="payment"
                                    checked={paymentMethod === 'khalti'}
                                    onChange={() => setPaymentMethod('khalti')}
                                    className="text-[#5C2D91] focus:ring-[#5C2D91]"
                                />
                                <div className="flex items-center gap-3 flex-1">
                                    <div className="w-12 h-8 bg-[#5C2D91] rounded flex items-center justify-center">
                                        <span className="text-white font-bold text-xs">KHALTI</span>
                                    </div>
                                    <div>
                                        <h3 className="font-medium text-gray-900">Pay with Khalti</h3>
                                        <p className="text-sm text-gray-500">Digital wallet, eBanking, Mobile Banking, Cards</p>
                                    </div>
                                </div>
                            </div>

                            {/* Cash on Delivery Option */}
                            <div
                                className={`p-4 border rounded-lg cursor-pointer flex items-center gap-3 ${paymentMethod === 'cash_on_delivery' ? 'border-[#2d5016] bg-green-50' : 'border-gray-200'}`}
                                onClick={() => setPaymentMethod('cash_on_delivery')}
                            >
                                <input
                                    type="radio"
                                    name="payment"
                                    checked={paymentMethod === 'cash_on_delivery'}
                                    onChange={() => setPaymentMethod('cash_on_delivery')}
                                    className="text-[#2d5016] focus:ring-[#2d5016]"
                                />
                                <div>
                                    <h3 className="font-medium text-gray-900">Cash on Delivery</h3>
                                    <p className="text-sm text-gray-500">Pay when you receive your order (B2B/Rental only)</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Order Review */}
                <div className="w-full lg:w-96">
                    <div className="bg-white rounded-lg shadow-md p-6 sticky top-8">
                        <h2 className="text-xl font-semibold text-gray-800 mb-6">Order Review</h2>

                        <div className="space-y-4 mb-6 max-h-60 overflow-y-auto">
                            {cartItems.map((item: any, idx) => (
                                item.product ? (
                                    <div key={idx} className="flex justify-between items-start text-sm">
                                        <div>
                                            <p className="font-medium text-gray-900">{item.product.name} x {item.quantity}</p>
                                            <p className="text-gray-500">Rs. {item.product.price} each</p>
                                        </div>
                                        <span className="font-medium text-gray-900">Rs. {item.product.price * item.quantity}</span>
                                    </div>
                                ) : null
                            ))}
                        </div>

                        <div className="space-y-3 mb-6 pb-6 border-b border-gray-100 border-t pt-4">
                            <div className="flex justify-between text-gray-600">
                                <span>Subtotal</span>
                                <span>Rs. {totalAmount}</span>
                            </div>
                            <div className="flex justify-between text-gray-600">
                                <span>Shipping</span>
                                <span className="text-green-600 font-medium">Free</span>
                            </div>
                        </div>

                        <div className="flex justify-between text-xl font-bold text-gray-900 mb-8">
                            <span>Total</span>
                            <span>Rs. {totalAmount}</span>
                        </div>

                        <button
                            type="submit"
                            form="checkout-form"
                            disabled={loading}
                            className={`w-full bg-[#2d5016] text-white py-3 rounded-lg font-medium transition-colors border-none cursor-pointer flex justify-center items-center ${loading ? 'opacity-70 cursor-not-allowed' : 'hover:bg-[#1e3a0f]'}`}
                        >
                            {loading ? (
                                <>
                                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    Processing...
                                </>
                            ) : (
                                'Place Order'
                            )}
                        </button>
                        <p className="text-xs text-gray-500 mt-4 text-center">
                            By placing your order, you agree to our Terms of Service and Privacy Policy.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CheckoutPage;

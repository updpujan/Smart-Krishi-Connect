import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import Message from '../../components/Message';

interface CartItem {
    product: {
        _id: string;
        name: string;
        price: number;
        finalPrice?: number;
        seller: string;
        quantity: number;
        unit?: string;
        images?: string[];
        type?: string;
        minQuantityB2B?: number;
    };
    quantity: number;
    price: number; // Price at time of adding to cart
}

const CheckoutPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const isBuyerView = location.pathname.startsWith('/buyer');
    const isVendorView = location.pathname.startsWith('/vendor');
    const { isAuthenticated, user } = useAuth();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [cartItems, setCartItems] = useState<CartItem[]>([]);
    const [subtotal, setSubtotal] = useState(0);
    const [addressAutoFilled, setAddressAutoFilled] = useState(false);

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
            fetchUserProfile();
        }
    }, [isAuthenticated]);

    const fetchUserProfile = async () => {
        try {
            const response = await api.get('/auth/me');
            if (response.data.success) {
                const u = response.data.data;
                if (u.deliveryAddress && u.deliveryAddress.fullName) {
                    const d = u.deliveryAddress;
                    setFormData({
                        fullName: d.fullName || u.name || '',
                        phone: d.phone || u.phone || '',
                        addressLine1: d.addressLine1 || u.address || '',
                        city: d.city || '',
                        state: d.state || '',
                        zipCode: d.zipCode || '',
                        country: d.country || 'Nepal',
                    });
                    setAddressAutoFilled(true);
                } else {
                    setFormData(prev => ({
                        ...prev,
                        fullName: prev.fullName || u.name || '',
                        phone: prev.phone || u.phone || '',
                        addressLine1: prev.addressLine1 || u.address || '',
                    }));
                }
            }
        } catch { /* ignore */ }
    };

    const fetchCart = async () => {
        try {
            const response = await api.get('/cart');
            if (response.data.success) {
                const items = response.data.data.items.filter((i: any) => i.product);
                setCartItems(items);
                const total = items.reduce((sum: number, item: any) => {
                    // Use stored price from cart item (price at time of adding)
                    const itemPrice = item.price || item.product.finalPrice || item.product.price;
                    return sum + (itemPrice * item.quantity);
                }, 0);
                setSubtotal(total);

                if (items.length === 0) {
                    navigate(isBuyerView ? '/buyer/marketplace' : isVendorView ? '/vendor/market' : '/marketplace');
                }
            }
        } catch (err) {
            setError('Failed to fetch cart');
        }
    };

    const shippingFee = (() => {
        // Check if any product is B2B
        const isB2BOrder = cartItems.some(item => item.product.type === 'B2B');
        return isB2BOrder ? 50 : 5; // Rs. 50 for B2B, Rs. 5 for B2C
    })();
    const grandTotal = subtotal + shippingFee;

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
                    const historyPath = isBuyerView ? '/buyer/purchase-history' : isVendorView ? '/vendor/purchase-history' : '/orders/history';
                    navigate(`${historyPath}?status=success`);
                }
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to place order');
            setLoading(false);
        }
    };

    if (!isAuthenticated) return null;

    return (
        <div className="page-shell">
            <h1 className="text-3xl font-bold text-[#2d5016] mb-8">Checkout</h1>

            {error && <Message type="error" message={error} onClose={() => setError('')} />}

            <div className="flex flex-col lg:flex-row gap-8">
                {/* Left: Order Details + Shipping + Payment */}
                <div className="flex-1 space-y-8">
                    {/* Order Items Detail */}
                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-800 mb-6">Order Items</h2>
                        <div className="space-y-4">
                            {cartItems.map((item) => (
                                <div key={item.product._id} className="flex flex-col items-start gap-4 border-b border-gray-100 py-3 last:border-0 sm:flex-row sm:items-center">
                                    <img
                                        src={item.product.images?.[0] ? `http://localhost:5000/${item.product.images[0]}` : 'https://via.placeholder.com/60'}
                                        alt={item.product.name}
                                        className="w-16 h-16 object-cover rounded-md"
                                    />
                                    <div className="flex-1">
                                        <h3 className="font-medium text-gray-900">{item.product.name}</h3>
                                        <p className="text-sm text-gray-500">
                                            Rs. {item.price || item.product.finalPrice || item.product.price} × {item.quantity}
                                            {item.product.unit && ` (${item.product.unit})`}
                                        </p>
                                    </div>
                                    <span className="font-semibold text-gray-900">Rs. {(((item.price || item.product.finalPrice || item.product.price) * item.quantity).toFixed(2))}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Shipping Address */}
                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-800 mb-4">Shipping Address</h2>
                        {addressAutoFilled && (
                            <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2 mb-4">
                                <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                                Delivery address auto-filled from your profile. You can still edit below.
                            </div>
                        )}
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
                                    <p className="text-sm text-gray-500">Pay when you receive your order</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right: Order Summary with fees */}
                <div className="w-full lg:w-96">
                        <div className="rounded-lg bg-white p-6 shadow-md lg:sticky lg:top-8">
                        <h2 className="text-xl font-semibold text-gray-800 mb-6">Payment Summary</h2>

                        <div className="space-y-3 mb-6 pb-6 border-b border-gray-100">
                            <div className="flex justify-between text-gray-600">
                                <span>Subtotal ({cartItems.length} items)</span>
                                <span>Rs. {subtotal}</span>
                            </div>
                            <div className="flex justify-between text-gray-600">
                                <span>Shipping Fee {cartItems.some(item => item.product.type === 'B2B') ? '(B2B)' : '(B2C)'}</span>
                                <span>Rs. {shippingFee}</span>
                            </div>
                        </div>

                        <div className="flex justify-between text-xl font-bold text-gray-900 mb-8">
                            <span>Total</span>
                            <span>Rs. {grandTotal}</span>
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
                                `Pay Rs. ${grandTotal.toFixed(2)}`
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

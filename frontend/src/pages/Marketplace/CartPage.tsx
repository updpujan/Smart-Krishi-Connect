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
        images: string[];
        seller: string;
        quantity: number; // Stock
        unit?: string;
        type?: string;
        minQuantityB2B?: number;
    };
    quantity: number; // Cart quantity
    price: number; // Price at time of adding to cart
}

interface Cart {
    _id: string;
    items: CartItem[];
    totalPrice?: number;
}

const CartPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const isBuyerView = location.pathname.startsWith('/buyer');
    const isVendorView = location.pathname.startsWith('/vendor');
    const { isAuthenticated } = useAuth();
    const [cart, setCart] = useState<Cart | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');

    useEffect(() => {
        if (isAuthenticated) {
            fetchCart();
        }
    }, [isAuthenticated]);

    const fetchCart = async () => {
        try {
            setLoading(true);
            const response = await api.get('/cart');
            if (response.data.success) {
                setCart(response.data.data);
            }
        } catch (err: any) {
            setError('Failed to fetch cart');
        } finally {
            setLoading(false);
        }
    };

    const updateQuantity = async (productId: string, newQuantity: number) => {
        if (newQuantity < 1) return;
        try {
            const response = await api.put(`/cart/${productId}`, { quantity: newQuantity });
            if (response.data.success) {
                setCart(response.data.data);
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to update quantity');
            setTimeout(() => setError(''), 3000);
        }
    };

    const removeItem = async (productId: string) => {
        try {
            const response = await api.delete(`/cart/${productId}`);
            if (response.data.success) {
                setCart(response.data.data);
                setSuccessMessage('Item removed from cart');
                setTimeout(() => setSuccessMessage(''), 3000);
            }
        } catch (err: any) {
            setError('Failed to remove item');
        }
    };

    const clearCart = async () => {
        if (!window.confirm('Are you sure you want to clear your cart?')) return;
        try {
            const response = await api.delete('/cart');
            if (response.data.success) {
                setCart(response.data.data);
                setSuccessMessage('Cart cleared');
                setTimeout(() => setSuccessMessage(''), 3000);
            }
        } catch (err: any) {
            setError('Failed to clear cart');
        }
    };

    const calculateTotal = () => {
        if (!cart || !cart.items) return 0;
        return cart.items.reduce((sum, item) => {
            if (!item.product) return sum;
            // Use stored price from cart (price at time of adding)
            const displayPrice = item.price || item.product.finalPrice || item.product.price;
            return sum + (displayPrice * item.quantity);
        }, 0);
    };

    // Check if any item has validation issues
    const getCartWarnings = () => {
        const warnings: string[] = [];
        if (!cart || !cart.items) return warnings;
        for (const item of cart.items) {
            if (!item.product) continue;
            if (item.product.quantity !== undefined && item.quantity > item.product.quantity) {
                warnings.push(`"${item.product.name}" — only ${item.product.quantity} in stock, but ${item.quantity} in cart.`);
            }
            if (item.product.type === 'B2B' && item.product.minQuantityB2B && item.quantity < item.product.minQuantityB2B) {
                warnings.push(`"${item.product.name}" — minimum order is ${item.product.minQuantityB2B}, but ${item.quantity} in cart.`);
            }
        }
        return warnings;
    };

    if (!isAuthenticated) {
        return (
            <div className="page-shell text-center text-gray-600">
                <p className="mb-4">Please login to view your cart</p>
                <button
                    onClick={() => navigate('/login')}
                    className="bg-[#2d5016] text-white px-6 py-2 rounded hover:bg-[#1e3a0f]"
                >
                    Login
                </button>
            </div>
        );
    }

    if (loading) return <div className="page-shell text-center text-gray-500">Loading cart...</div>;

    const totalAmount = calculateTotal();
    const cartWarnings = getCartWarnings();
    const hasIssues = cartWarnings.length > 0;

    return (
        <div className="page-shell">
            <h1 className="text-3xl font-bold text-[#2d5016] mb-8">Shopping Cart</h1>

            {successMessage && (
                <Message type="success" message={successMessage} onClose={() => setSuccessMessage('')} />
            )}
            {error && (
                <Message type="error" message={error} onClose={() => setError('')} />
            )}

            {cartWarnings.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                    <h3 className="text-red-700 font-semibold mb-2">⚠ Please fix the following issues before checkout:</h3>
                    <ul className="list-disc list-inside text-red-600 text-sm space-y-1">
                        {cartWarnings.map((w) => (
                            <li key={`warning-${w.substring(0, 20)}`}>{w}</li>
                        ))}
                    </ul>
                </div>
            )}

            {cart && cart.items && cart.items.length > 0 ? (
                <div className="flex flex-col lg:flex-row gap-8">
                    {/* Cart Items List */}
                    <div className="flex-1 bg-white rounded-lg shadow-md p-6">
                        <div className="mb-6 flex flex-col gap-3 border-b border-gray-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                            <h2 className="text-xl font-semibold text-gray-800">Items ({cart.items.length})</h2>
                            <button
                                onClick={clearCart}
                                className="text-red-500 text-sm hover:underline border-none bg-transparent cursor-pointer"
                            >
                                Clear Cart
                            </button>
                        </div>

                        <div className="space-y-6">
                            {cart.items.map((item) => {
                                if (!item.product) return null;
                                const isOverStock = item.product.quantity !== undefined && item.quantity > item.product.quantity;
                                const isBelowMinB2B = item.product.type === 'B2B' && item.product.minQuantityB2B !== undefined && item.quantity < item.product.minQuantityB2B;
                                const minQty = item.product.type === 'B2B' && item.product.minQuantityB2B ? item.product.minQuantityB2B : 1;

                                return (
                                    <div key={item.product._id} className={`flex flex-col items-start gap-4 border-b border-gray-100 py-4 last:border-0 sm:flex-row sm:items-center ${isOverStock || isBelowMinB2B ? 'rounded-lg bg-red-50 p-3' : ''}`}>
                                        <img
                                            src={item.product.images?.[0] ? `http://localhost:5000/${item.product.images[0]}` : 'https://via.placeholder.com/100'}
                                            alt={item.product.name}
                                            className="w-24 h-24 object-cover rounded-md"
                                        />

                                        <div className="flex-1 text-center sm:text-left">
                                            <h3 className="text-lg font-medium text-gray-900">{item.product.name}</h3>
                                            <p className="text-[#2d5016] font-bold">Rs. {item.price || item.product.finalPrice || item.product.price}</p>
                                            {item.product.unit && <p className="text-xs text-gray-500">Per {item.product.unit}</p>}
                                            {isOverStock && (
                                                <p className="text-xs text-red-600 font-medium mt-1">⚠ Only {item.product.quantity} in stock</p>
                                            )}
                                            {isBelowMinB2B && (
                                                <p className="text-xs text-red-600 font-medium mt-1">⚠ Min order: {item.product.minQuantityB2B}</p>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-3">
                                            <button
                                                onClick={() => updateQuantity(item.product._id, item.quantity - 1)}
                                                className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center hover:bg-gray-100 bg-white cursor-pointer"
                                                disabled={item.quantity <= minQty}
                                            >
                                                -
                                            </button>
                                            <span className={`w-8 text-center font-medium ${isOverStock || isBelowMinB2B ? 'text-red-600' : ''}`}>{item.quantity}</span>
                                            <button
                                                onClick={() => updateQuantity(item.product._id, item.quantity + 1)}
                                                className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center hover:bg-gray-100 bg-white cursor-pointer"
                                                disabled={item.product.quantity !== undefined && item.quantity >= item.product.quantity}
                                            >
                                                +
                                            </button>
                                        </div>

                                        <div className="text-left font-medium text-gray-800 sm:w-24 sm:text-right">
                                            Rs. {((item.price || item.product.finalPrice || item.product.price) * item.quantity).toFixed(2)}
                                        </div>

                                        <button
                                            onClick={() => removeItem(item.product._id)}
                                            className="text-gray-400 hover:text-red-500 p-2 bg-transparent border-none cursor-pointer"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                            </svg>
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Checkout Summary */}
                    <div className="w-full lg:w-96">
                        <div className="rounded-lg bg-white p-6 shadow-md lg:sticky lg:top-8">
                            <h2 className="text-xl font-semibold text-gray-800 mb-6">Order Summary</h2>

                            <div className="space-y-3 mb-6 pb-6 border-b border-gray-100">
                                <div className="flex justify-between text-gray-600">
                                    <span>Subtotal ({cart.items.length} items)</span>
                                    <span>Rs. {totalAmount}</span>
                                </div>
                            </div>

                            <div className="flex justify-between text-xl font-bold text-gray-900 mb-8">
                                <span>Total</span>
                                <span>Rs. {totalAmount}</span>
                            </div>

                            <button
                                onClick={() => navigate(isBuyerView ? '/buyer/checkout' : isVendorView ? '/vendor/checkout' : '/checkout')}
                                disabled={hasIssues}
                                className={`w-full py-3 rounded-lg font-medium transition-colors border-none cursor-pointer text-base ${hasIssues ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : 'bg-[#2d5016] text-white hover:bg-[#1e3a0f]'}`}
                            >
                                Proceed to Checkout
                            </button>

                            {hasIssues && (
                                <p className="text-xs text-red-500 mt-2 text-center">Fix cart issues above before proceeding</p>
                            )}

                            <button
                                onClick={() => navigate(isBuyerView ? '/buyer/marketplace' : isVendorView ? '/vendor/market' : '/marketplace')}
                                className="w-full mt-4 text-[#2d5016] bg-transparent hover:underline py-2 border-none cursor-pointer text-sm"
                            >
                                Continue Shopping
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="rounded-lg bg-white p-8 text-center shadow-md sm:p-12">
                    <svg className="w-24 h-24 mx-auto text-gray-300 mb-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    <h2 className="text-2xl font-semibold text-gray-800 mb-2">Your cart is empty</h2>
                    <p className="text-gray-500 mb-8">Looks like you haven't added anything to your cart yet.</p>
                    <button
                        onClick={() => navigate(isBuyerView ? '/buyer/marketplace' : isVendorView ? '/vendor/market' : '/marketplace')}
                        className="bg-[#2d5016] text-white px-8 py-3 rounded-lg font-medium hover:bg-[#1e3a0f] transition-colors border-none cursor-pointer"
                    >
                        Start Shopping
                    </button>
                </div>
            )}
        </div>
    );
};

export default CartPage;

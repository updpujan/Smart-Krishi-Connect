import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { Product } from '../../types';
import Message from '../../components/Message';

const VendorB2BProductGroup: React.FC = () => {
    const { productName } = useParams<{ productName: string }>();
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [successMessage, setSuccessMessage] = useState('');
    const [cartError, setCartError] = useState('');
    const { isAuthenticated } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        if (productName) {
            fetchProductsByName();
        }
    }, [productName]);

    const fetchProductsByName = async () => {
        try {
            const response = await api.get(`/products/b2b/by-name/${encodeURIComponent(productName!)}`);
            if (response.data.success) {
                setProducts(response.data.data);
            }
        } catch (error) {
            console.error('Error fetching B2B products:', error);
        } finally {
            setLoading(false);
        }
    };

    const addToCart = async (e: React.MouseEvent, productId: string) => {
        e.preventDefault();
        if (!isAuthenticated) return;

        try {
            const response = await api.post('/cart', { productId, quantity: 1 });
            if (response.data.success) {
                setSuccessMessage('Item added to cart!');
                setTimeout(() => setSuccessMessage(''), 3000);
            }
        } catch (err: any) {
            setCartError(err.response?.data?.message || 'Failed to add to cart');
            setTimeout(() => setCartError(''), 3000);
        }
    };

    if (loading) {
        return <div className="text-center py-16 text-gray-600">Loading...</div>;
    }

    return (
        <div className="page-shell">
            <div className="mb-8">
                <button
                    onClick={() => navigate('/vendor/b2b-market')}
                    className="text-[#2d5016] hover:underline mb-4 inline-flex items-center gap-2 bg-transparent border-none cursor-pointer text-base"
                >
                    ← Back to B2B Market
                </button>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-[#2d5016] text-3xl font-bold">{productName}</h1>
                        <p className="text-gray-600 mt-1">
                            {products.length} {products.length === 1 ? 'vendor' : 'vendors'} selling this product
                        </p>
                    </div>
                    <Link
                        to="/cart"
                        className="flex w-full items-center justify-center gap-2 rounded border border-[#2d5016] bg-white px-4 py-2 text-[#2d5016] no-underline hover:bg-green-50 sm:w-auto"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                        <span className="font-medium">Cart</span>
                    </Link>
                </div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded p-4 mb-8">
                <div className="flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-blue-800 text-sm">B2B Marketplace - These products are available for bulk/wholesale orders.</p>
                </div>
            </div>

            {successMessage && <Message type="success" message={successMessage} onClose={() => setSuccessMessage('')} />}
            {cartError && <Message type="error" message={cartError} onClose={() => setCartError('')} />}

            {!isAuthenticated && (
                <div className="bg-blue-50 border border-blue-200 rounded p-4 mb-8 text-center">
                    <p>Please <Link to="/login" className="text-[#2d5016] font-medium hover:underline">login</Link> to purchase products</p>
                </div>
            )}

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {products.length === 0 ? (
                    <div className="col-span-full text-center py-16 text-gray-600">No products found</div>
                ) : (
                    products.map((product) => (
                        <div key={product._id} className="bg-white rounded-lg overflow-hidden shadow-md transition-all hover:-translate-y-1 hover:shadow-lg border-2 border-blue-100">
                            <Link to={`/vendor/b2b-market/product/${product._id}`} className="no-underline text-inherit">
                                {product.images.length > 0 && (
                                    <img src={`http://localhost:5000/${product.images[0]}`} alt={product.name} className="w-full h-48 object-cover" />
                                )}
                                <div className="p-4">
                                    <div className="flex justify-between items-start mb-2">
                                        <h3 className="text-[#2d5016] text-lg font-semibold">{product.name}</h3>
                                    </div>
                                    <p className="text-gray-600 text-sm mb-4 line-clamp-2">{product.description.substring(0, 100)}...</p>
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="text-xl font-bold text-[#2d5016]">Rs. {product.price}</span>
                                    </div>
                                    {product.minQuantityB2B && (
                                        <p className="text-sm text-blue-600 mb-2">Min. Order: {product.minQuantityB2B} {product.unit || 'units'}</p>
                                    )}
                                    {product.quantity !== undefined && product.quantity <= 10 && product.quantity > 0 && (
                                        <p className="text-sm text-orange-600 font-medium mb-2">⚠ Low Stock</p>
                                    )}
                                    {product.quantity !== undefined && product.quantity === 0 && (
                                        <p className="text-sm text-red-600 font-medium mb-2">Out of Stock</p>
                                    )}
                                    <div className="pt-3 border-t border-gray-100">
                                        <div className="flex justify-between items-center">
                                            <div>
                                                <p className="text-sm text-gray-700 font-medium">
                                                    {typeof product.seller === 'object' ? product.seller.name : 'Unknown'}
                                                </p>
                                                {typeof product.seller === 'object' && product.seller.organizationName && (
                                                    <p className="text-xs text-gray-500">{product.seller.organizationName}</p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </Link>
                            <div className="px-4 pb-4">
                                {isAuthenticated ? (
                                    product.quantity && product.quantity > 0 ? (
                                        <button
                                            onClick={(e) => addToCart(e, product._id)}
                                            className="w-full bg-[#2d5016] text-white py-2 rounded font-medium hover:bg-[#1e3a0f] transition-colors border-none cursor-pointer flex items-center justify-center gap-2"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                                            </svg>
                                            Add to Cart
                                        </button>
                                    ) : (
                                        <button
                                            disabled
                                            className="w-full bg-gray-300 text-gray-500 py-2 rounded font-medium border-none cursor-not-allowed flex items-center justify-center gap-2"
                                        >
                                            Out of Stock
                                        </button>
                                    )
                                ) : (
                                    <div className="h-2"></div>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default VendorB2BProductGroup;

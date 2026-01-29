import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { Product } from '../../types';
import ReportButton from '../../components/Report/ReportButton';
import Message from '../../components/Message';

interface ProductGroupProps {
    isVendorView?: boolean;
}

const ProductGroup: React.FC<ProductGroupProps> = ({ isVendorView = false }) => {
    const { productName } = useParams<{ productName: string }>();
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [successMessage, setSuccessMessage] = useState('');
    const [cartError, setCartError] = useState('');
    const { isAuthenticated, user } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        if (productName) {
            fetchProductsByName();
        }
    }, [productName]);

    const fetchProductsByName = async () => {
        try {
            const response = await api.get(`/products/by-name/${encodeURIComponent(productName!)}`);
            if (response.data.success) {
                setProducts(response.data.data);
            }
        } catch (error) {
            console.error('Error fetching products:', error);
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
        <div className="p-8 max-w-7xl mx-auto">
            <div className="mb-8">
                <button
                    onClick={() => navigate(isVendorView ? '/vendor/market' : '/marketplace')}
                    className="text-[#2d5016] hover:underline mb-4 inline-flex items-center gap-2 bg-transparent border-none cursor-pointer text-base"
                >
                    ← Back to Marketplace
                </button>
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-[#2d5016] text-3xl font-bold">{productName}</h1>
                        <p className="text-gray-600 mt-1">
                            {products.length} {products.length === 1 ? 'vendor' : 'vendors'} selling this product
                        </p>
                    </div>
                    <Link
                        to="/cart"
                        className="bg-white text-[#2d5016] border border-[#2d5016] px-4 py-2 rounded flex items-center gap-2 no-underline hover:bg-green-50"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                        <span className="font-medium">Cart</span>
                    </Link>
                </div>
            </div>

            {successMessage && <Message type="success" message={successMessage} onClose={() => setSuccessMessage('')} />}
            {cartError && <Message type="error" message={cartError} onClose={() => setCartError('')} />}

            {!isAuthenticated && (
                <div className="bg-blue-50 border border-blue-200 rounded p-4 mb-8 text-center">
                    <p>Please <Link to="/login" className="text-[#2d5016] font-medium hover:underline">login</Link> to purchase products</p>
                </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                {products.length === 0 ? (
                    <div className="col-span-full text-center py-16 text-gray-600">No products found</div>
                ) : (
                    products.map((product) => (
                        <div key={product._id} className="bg-white rounded-lg overflow-hidden shadow-md transition-all hover:-translate-y-1 hover:shadow-lg">
                            <Link to={isVendorView ? `/vendor/market/product/${product._id}` : `/marketplace/${product._id}`} className="no-underline text-inherit">
                                {product.images.length > 0 && (
                                    <img src={`http://localhost:5000/${product.images[0]}`} alt={product.name} className="w-full h-48 object-cover" />
                                )}
                                <div className="p-4">
                                    <div className="flex justify-between items-start mb-2">
                                        <h3 className="text-[#2d5016] text-lg font-semibold">{product.name}</h3>
                                        <span className={`px-2 py-1 rounded text-xs font-medium ${product.type === 'B2B' ? 'bg-blue-100 text-blue-800' :
                                            product.type === 'B2C' ? 'bg-green-100 text-green-800' :
                                                'bg-yellow-100 text-yellow-800'
                                            }`}>{product.type}</span>
                                    </div>
                                    <p className="text-gray-600 text-sm mb-4 line-clamp-2">{product.description.substring(0, 100)}...</p>
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="text-xl font-bold text-[#2d5016]">Rs. {product.price}</span>
                                    </div>
                                    {product.quantity && (
                                        <p className="text-sm text-gray-500 mb-2">Available: {product.quantity} {product.unit || 'units'}</p>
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
                                            <ReportButton
                                                referenceType="product"
                                                referenceId={product._id}
                                                reportedUser={typeof product.seller === 'object' ? product.seller._id : undefined}
                                                variant="icon"
                                                className="text-xs"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </Link>
                            <div className="px-4 pb-4">
                                {isAuthenticated && product.type !== 'rental' ? (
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

export default ProductGroup;

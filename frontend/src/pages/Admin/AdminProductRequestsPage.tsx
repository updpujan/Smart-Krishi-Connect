import React, { useState, useEffect } from 'react';
import api from '../../utils/api';

interface Product {
    _id: string;
    name: string;
    description: string;
    price: number;
    category: string;
    type: string;
    images: string[];
    quantity?: number;
    unit?: string;
    status: 'pending' | 'verified' | 'rejected';
    rejectionReason?: string;
    seller: {
        _id: string;
        name: string;
        email: string;
        phone?: string;
        organizationName?: string;
    };
    reviewedBy?: {
        _id: string;
        name: string;
        email: string;
    };
    reviewedAt?: string;
    createdAt: string;
}

const AdminProductRequestsPage: React.FC = () => {
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'verified' | 'rejected'>('all');
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [rejectionReason, setRejectionReason] = useState('');
    const [actionLoading, setActionLoading] = useState(false);

    useEffect(() => {
        fetchProducts();
    }, []);

    const fetchProducts = async () => {
        try {
            const response = await api.get('/products/admin/pending');
            if (response.data.success) {
                setProducts(response.data.data);
            }
        } catch (error) {
            console.error('Error fetching products:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleApprove = async (productId: string) => {
        setActionLoading(true);
        try {
            const response = await api.put(`/products/admin/${productId}/review`, {
                status: 'verified',
            });
            if (response.data.success) {
                fetchProducts();
            }
        } catch (error) {
            console.error('Error approving product:', error);
        } finally {
            setActionLoading(false);
        }
    };

    const handleRejectClick = (product: Product) => {
        setSelectedProduct(product);
        setRejectionReason('');
        setShowRejectModal(true);
    };

    const handleRejectConfirm = async () => {
        if (!selectedProduct || !rejectionReason.trim()) return;

        setActionLoading(true);
        try {
            const response = await api.put(`/products/admin/${selectedProduct._id}/review`, {
                status: 'rejected',
                rejectionReason: rejectionReason.trim(),
            });
            if (response.data.success) {
                setShowRejectModal(false);
                setSelectedProduct(null);
                setRejectionReason('');
                fetchProducts();
            }
        } catch (error) {
            console.error('Error rejecting product:', error);
        } finally {
            setActionLoading(false);
        }
    };

    if (loading) {
        return <div className="flex items-center justify-center h-full">Loading...</div>;
    }

    const filteredProducts = activeTab === 'all'
        ? products
        : products.filter(p => p.status === activeTab);

    const getStatusBadge = (status: string) => {
        const styles = {
            pending: 'bg-yellow-100 text-yellow-800',
            verified: 'bg-green-100 text-green-800',
            rejected: 'bg-red-100 text-red-800',
        };
        return styles[status as keyof typeof styles] || 'bg-gray-100 text-gray-800';
    };

    return (
        <div className="p-8 min-h-full">
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-800 mb-2">Product Requests</h1>
                <p className="text-gray-600">Review and approve vendor product submissions</p>
            </div>

            {/* Tabs */}
            <div className="bg-white rounded-lg shadow-md p-4 mb-6">
                <div className="flex gap-2 border-b border-gray-200">
                    <button
                        onClick={() => setActiveTab('all')}
                        className={`px-4 py-2 font-medium transition-colors ${activeTab === 'all'
                            ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                            : 'text-gray-600 hover:text-[#2d5016]'
                            }`}
                    >
                        All ({products.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('pending')}
                        className={`px-4 py-2 font-medium transition-colors ${activeTab === 'pending'
                            ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                            : 'text-gray-600 hover:text-[#2d5016]'
                            }`}
                    >
                        Pending ({products.filter(p => p.status === 'pending').length})
                    </button>
                    <button
                        onClick={() => setActiveTab('verified')}
                        className={`px-4 py-2 font-medium transition-colors ${activeTab === 'verified'
                            ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                            : 'text-gray-600 hover:text-[#2d5016]'
                            }`}
                    >
                        Verified ({products.filter(p => p.status === 'verified').length})
                    </button>
                    <button
                        onClick={() => setActiveTab('rejected')}
                        className={`px-4 py-2 font-medium transition-colors ${activeTab === 'rejected'
                            ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                            : 'text-gray-600 hover:text-[#2d5016]'
                            }`}
                    >
                        Rejected ({products.filter(p => p.status === 'rejected').length})
                    </button>
                </div>
            </div>

            {/* Products List */}
            {filteredProducts.length === 0 ? (
                <div className="bg-white rounded-lg shadow-md p-8 text-center">
                    <p className="text-gray-600">No {activeTab === 'all' ? '' : activeTab} products found</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {filteredProducts.map((product) => (
                        <div key={product._id} className="bg-white rounded-lg shadow-md p-6">
                            <div className="flex gap-6">
                                {/* Product Image */}
                                <div className="flex-shrink-0">
                                    <img
                                        src={product.images?.[0] ? `http://localhost:5000/${product.images[0]}` : 'https://via.placeholder.com/120'}
                                        alt={product.name}
                                        className="w-28 h-28 object-cover rounded-lg bg-gray-100"
                                    />
                                </div>

                                {/* Product Info */}
                                <div className="flex-1">
                                    <div className="flex items-center gap-3 mb-2">
                                        <h3 className="text-lg font-semibold text-[#2d5016]">{product.name}</h3>
                                        <span className={`px-3 py-1 rounded text-xs font-medium ${getStatusBadge(product.status)}`}>
                                            {product.status.charAt(0).toUpperCase() + product.status.slice(1)}
                                        </span>
                                    </div>

                                    <p className="text-gray-600 text-sm mb-3 line-clamp-2">{product.description}</p>

                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                        <div>
                                            <span className="text-gray-500">Price:</span>{' '}
                                            <span className="font-medium">Rs. {product.price}</span>
                                        </div>
                                        <div>
                                            <span className="text-gray-500">Category:</span>{' '}
                                            <span className="font-medium capitalize">{product.category}</span>
                                        </div>
                                        <div>
                                            <span className="text-gray-500">Type:</span>{' '}
                                            <span className="font-medium">{product.type}</span>
                                        </div>
                                        {product.quantity && (
                                            <div>
                                                <span className="text-gray-500">Stock:</span>{' '}
                                                <span className="font-medium">{product.quantity} {product.unit}</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Seller Info */}
                                    <div className="mt-3 p-3 bg-gray-50 rounded">
                                        <p className="text-sm">
                                            <span className="text-gray-500">Seller:</span>{' '}
                                            <span className="font-medium">{product.seller?.name}</span>
                                            {product.seller?.organizationName && (
                                                <span className="text-gray-500"> ({product.seller.organizationName})</span>
                                            )}
                                        </p>
                                        <p className="text-sm text-gray-600">
                                            {product.seller?.email} {product.seller?.phone && `• ${product.seller.phone}`}
                                        </p>
                                        <p className="text-xs text-gray-400 mt-1">
                                            Submitted: {new Date(product.createdAt).toLocaleString()}
                                        </p>
                                    </div>

                                    {/* Review Info (for processed products) */}
                                    {product.status !== 'pending' && product.reviewedBy && (
                                        <div className="mt-3 p-3 bg-gray-50 rounded">
                                            <p className="text-sm text-gray-600">
                                                <strong>Reviewed by:</strong> {product.reviewedBy.name}
                                            </p>
                                            {product.reviewedAt && (
                                                <p className="text-sm text-gray-600">
                                                    <strong>Reviewed on:</strong> {new Date(product.reviewedAt).toLocaleString()}
                                                </p>
                                            )}
                                            {product.status === 'rejected' && product.rejectionReason && (
                                                <p className="text-sm text-red-600 mt-2">
                                                    <strong>Rejection Reason:</strong> {product.rejectionReason}
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Action Buttons */}
                                {product.status === 'pending' && (
                                    <div className="flex flex-col gap-2">
                                        <button
                                            onClick={() => handleApprove(product._id)}
                                            disabled={actionLoading}
                                            className="bg-green-500 text-white px-4 py-2 rounded border-none cursor-pointer font-medium transition-colors hover:bg-green-600 disabled:opacity-50"
                                        >
                                            Approve
                                        </button>
                                        <button
                                            onClick={() => handleRejectClick(product)}
                                            disabled={actionLoading}
                                            className="bg-red-500 text-white px-4 py-2 rounded border-none cursor-pointer font-medium transition-colors hover:bg-red-600 disabled:opacity-50"
                                        >
                                            Reject
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Reject Modal */}
            {showRejectModal && selectedProduct && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg w-full max-w-md">
                        <div className="p-6">
                            <h3 className="text-lg font-semibold text-gray-800 mb-2">Reject Product</h3>
                            <p className="text-gray-600 text-sm mb-4">
                                Please provide a reason for rejecting "{selectedProduct.name}"
                            </p>
                            <textarea
                                value={rejectionReason}
                                onChange={(e) => setRejectionReason(e.target.value)}
                                placeholder="Enter rejection reason..."
                                rows={4}
                                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                            />
                        </div>
                        <div className="flex gap-3 p-4 border-t border-gray-200">
                            <button
                                onClick={() => {
                                    setShowRejectModal(false);
                                    setSelectedProduct(null);
                                }}
                                className="flex-1 px-4 py-2 border border-gray-300 rounded text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleRejectConfirm}
                                disabled={!rejectionReason.trim() || actionLoading}
                                className="flex-1 px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 transition-colors cursor-pointer disabled:opacity-50 border-none"
                            >
                                {actionLoading ? 'Rejecting...' : 'Reject'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminProductRequestsPage;

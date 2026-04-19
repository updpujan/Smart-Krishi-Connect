import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';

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
                showSuccessToast('Product approved successfully.');
            }
        } catch (error) {
            console.error('Error approving product:', error);
            showErrorToast('Failed to approve product.');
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
                showSuccessToast('Product rejected successfully.');
            }
        } catch (error) {
            console.error('Error rejecting product:', error);
            showErrorToast('Failed to reject product.');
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
        <div className="page-shell-wide space-y-6">
            <div className="mb-8">
                <h1 className="mb-2 text-2xl font-bold text-gray-800 sm:text-3xl">Product Requests</h1>
                <p className="text-gray-600">Review and approve vendor product submissions</p>
            </div>

            {/* Tabs */}
            <div className="mb-6 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
                <div className="flex min-w-max gap-2 overflow-x-auto border-b border-gray-200 pb-1">
                    <button
                        onClick={() => setActiveTab('all')}
                        className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${activeTab === 'all'
                            ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                            : 'text-gray-600 hover:text-[#2d5016]'
                            }`}
                    >
                        All ({products.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('pending')}
                        className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${activeTab === 'pending'
                            ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                            : 'text-gray-600 hover:text-[#2d5016]'
                            }`}
                    >
                        Pending ({products.filter(p => p.status === 'pending').length})
                    </button>
                    <button
                        onClick={() => setActiveTab('verified')}
                        className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${activeTab === 'verified'
                            ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                            : 'text-gray-600 hover:text-[#2d5016]'
                            }`}
                    >
                        Verified ({products.filter(p => p.status === 'verified').length})
                    </button>
                    <button
                        onClick={() => setActiveTab('rejected')}
                        className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${activeTab === 'rejected'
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
                <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm sm:p-8">
                    <p className="text-gray-600">No {activeTab === 'all' ? '' : activeTab} products found</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {filteredProducts.map((product) => (
                        <div key={product._id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
                            <div className="flex flex-col gap-5 lg:flex-row">
                                {/* Product Image */}
                                <div className="flex-shrink-0">
                                    <img
                                        src={product.images?.[0] ? `http://localhost:5000/${product.images[0]}` : 'https://via.placeholder.com/120'}
                                        alt={product.name}
                                        className="mx-auto h-32 w-full max-w-[220px] rounded-xl bg-gray-100 object-cover sm:mx-0 sm:h-28 sm:w-28"
                                    />
                                </div>

                                {/* Product Info */}
                                <div className="flex-1 space-y-4">
                                    <div className="flex flex-wrap items-center gap-3">
                                        <h3 className="text-lg font-semibold text-[#2d5016]">{product.name}</h3>
                                        <span className={`px-3 py-1 rounded text-xs font-medium ${getStatusBadge(product.status)}`}>
                                            {product.status.charAt(0).toUpperCase() + product.status.slice(1)}
                                        </span>
                                    </div>

                                    <p className="text-sm leading-6 text-gray-600">{product.description}</p>

                                    <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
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
                                    <div className="rounded-xl bg-gray-50 p-4">
                                        <p className="text-sm leading-6">
                                            <span className="text-gray-500">Seller:</span>{' '}
                                            <span className="font-medium">{product.seller?.name}</span>
                                            {product.seller?.organizationName && (
                                                <span className="text-gray-500"> ({product.seller.organizationName})</span>
                                            )}
                                        </p>
                                        <p className="text-sm leading-6 text-gray-600">
                                            {product.seller?.email} {product.seller?.phone && `• ${product.seller.phone}`}
                                        </p>
                                        <p className="text-xs text-gray-400 mt-1">
                                            Submitted: {new Date(product.createdAt).toLocaleString()}
                                        </p>
                                    </div>

                                    {/* Review Info (for processed products) */}
                                    {product.status !== 'pending' && product.reviewedBy && (
                                        <div className="rounded-xl bg-gray-50 p-4">
                                            <p className="text-sm leading-6 text-gray-600">
                                                <strong>Reviewed by:</strong> {product.reviewedBy.name}
                                            </p>
                                            {product.reviewedAt && (
                                                <p className="text-sm leading-6 text-gray-600">
                                                    <strong>Reviewed on:</strong> {new Date(product.reviewedAt).toLocaleString()}
                                                </p>
                                            )}
                                            {product.status === 'rejected' && product.rejectionReason && (
                                                <p className="mt-2 text-sm leading-6 text-red-600">
                                                    <strong>Rejection Reason:</strong> {product.rejectionReason}
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Action Buttons */}
                                {product.status === 'pending' && (
                                    <div className="flex w-full flex-col gap-2 sm:w-auto">
                                        <button
                                            onClick={() => handleApprove(product._id)}
                                            disabled={actionLoading}
                                            className="rounded-lg bg-green-500 px-4 py-2 text-white transition-colors hover:bg-green-600 disabled:opacity-50"
                                        >
                                            Approve
                                        </button>
                                        <button
                                            onClick={() => handleRejectClick(product)}
                                            disabled={actionLoading}
                                            className="rounded-lg bg-red-500 px-4 py-2 text-white transition-colors hover:bg-red-600 disabled:opacity-50"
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
                <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-3 sm:p-4">
                    <div className="flex min-h-full items-center justify-center">
                    <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
                        <div className="p-4 sm:p-6">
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
                        <div className="flex flex-col-reverse gap-3 border-t border-gray-200 p-4 sm:flex-row">
                            <button
                                onClick={() => {
                                    setShowRejectModal(false);
                                    setSelectedProduct(null);
                                }}
                                className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-gray-700 transition-colors hover:bg-gray-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleRejectConfirm}
                                disabled={!rejectionReason.trim() || actionLoading}
                                className="flex-1 rounded-lg bg-red-500 px-4 py-2 text-white transition-colors hover:bg-red-600 disabled:opacity-50"
                            >
                                {actionLoading ? 'Rejecting...' : 'Reject'}
                            </button>
                        </div>
                    </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminProductRequestsPage;

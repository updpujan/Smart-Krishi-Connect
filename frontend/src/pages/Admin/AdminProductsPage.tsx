import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';
import { useNavigate } from 'react-router-dom';

interface ProductData {
    _id: string;
    name: string;
    description: string;
    price: number;
    category: string;
    type: string;
    images: string[];
    seller: { _id: string; name: string; email: string };
    sellerType: string;
    quantity?: number;
    unit?: string;
    location?: { city?: string; district?: string };
    rentalInfo?: { pricePerHour?: number; pricePerDay?: number; availability?: boolean };
    priceB2B?: number;
    minQuantityB2B?: number;
    isAvailable: boolean;
    averageRating: number;
    numReviews: number;
    status: string;
    rejectionReason?: string;
    createdAt: string;
}

const AdminProductsPage: React.FC = () => {
    const navigate = useNavigate();
    const [products, setProducts] = useState<ProductData[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ total: 0, pages: 1 });
    const [selectedProduct, setSelectedProduct] = useState<ProductData | null>(null);
    const [orderStats, setOrderStats] = useState<any>(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);

    const fetchProducts = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.set('page', page.toString());
            params.set('limit', '20');
            if (search) params.set('search', search);
            if (categoryFilter) params.set('category', categoryFilter);
            if (typeFilter) params.set('type', typeFilter);
            if (statusFilter) params.set('status', statusFilter);

            const res = await api.get(`/admin/products-manage?${params.toString()}`);
            if (res.data.success) {
                setProducts(res.data.data.products);
                setPagination(res.data.data.pagination);
            }
        } catch (err) {
            console.error('Error fetching products:', err);
        } finally {
            setLoading(false);
        }
    }, [page, search, categoryFilter, typeFilter, statusFilter]);

    useEffect(() => { fetchProducts(); }, [fetchProducts]);
    useEffect(() => { setPage(1); }, [search, categoryFilter, typeFilter, statusFilter]);

    const openProductDetail = async (product: ProductData) => {
        setSelectedProduct(product);
        setDetailLoading(true);
        try {
            const res = await api.get(`/admin/products-manage/${product._id}`);
            if (res.data.success) {
                setSelectedProduct(res.data.data.product);
                setOrderStats(res.data.data.orderStats);
            }
        } catch (err) {
            console.error('Error fetching product detail:', err);
        } finally {
            setDetailLoading(false);
        }
    };

    const handleModerate = async (action: string) => {
        if (!selectedProduct) return;
        setActionLoading(true);
        try {
            const reason = action === 'remove' ? prompt('Reason for removal:') : '';
            if (action === 'remove' && !reason) { setActionLoading(false); return; }
            await api.put(`/admin/products-manage/${selectedProduct._id}/moderate`, { action, reason });
            const res = await api.get(`/admin/products-manage/${selectedProduct._id}`);
            if (res.data.success) setSelectedProduct(res.data.data.product);
            fetchProducts();
        } catch (err) {
            console.error('Error moderating product:', err);
        } finally {
            setActionLoading(false);
        }
    };

    const getStatusBadge = (status: string, isAvailable: boolean) => {
        if (status === 'rejected') return { label: 'Rejected', color: 'bg-red-100 text-red-700' };
        if (!isAvailable) return { label: 'Unsalable', color: 'bg-orange-100 text-orange-700' };
        if (status === 'pending') return { label: 'Pending', color: 'bg-yellow-100 text-yellow-700' };
        return { label: 'Verified', color: 'bg-green-100 text-green-700' };
    };

    return (
        <div className="p-6 min-h-full">
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-800">Product Management</h1>
                <p className="text-gray-500 text-sm mt-1">View all products, manage availability, and moderate listings</p>
            </div>

            {/* Search & Filters */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
                <div className="flex flex-wrap gap-3">
                    <div className="flex-1 min-w-[240px]">
                        <div className="relative">
                            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input type="text" placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30 focus:border-[#2d5016]" />
                        </div>
                    </div>
                    <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30">
                        <option value="">All Categories</option>
                        <option value="seeds">Seeds</option>
                        <option value="fertilizers">Fertilizers</option>
                        <option value="pesticides">Pesticides</option>
                        <option value="equipment">Equipment</option>
                        <option value="machinery">Machinery</option>
                        <option value="other">Other</option>
                    </select>
                    <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30">
                        <option value="">All Types</option>
                        <option value="B2B">B2B</option>
                        <option value="B2C">B2C</option>
                        <option value="rental">Rental</option>
                    </select>
                    <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30">
                        <option value="">All Status</option>
                        <option value="pending">Pending</option>
                        <option value="verified">Verified</option>
                        <option value="rejected">Rejected</option>
                    </select>
                </div>
            </div>

            {/* Products Table */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-20 text-gray-500">Loading products...</div>
                ) : products.length === 0 ? (
                    <div className="flex items-center justify-center py-20 text-gray-500">No products found</div>
                ) : (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-200">
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Product</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Category</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Type</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Price</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Seller</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Qty</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Status</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Date</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {products.map(product => {
                                        const badge = getStatusBadge(product.status, product.isAvailable);
                                        return (
                                            <tr key={product._id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer" onClick={() => openProductDetail(product)}>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-3">
                                                        {product.images[0] ? (
                                                            <img src={product.images[0]} alt="" className="w-10 h-10 rounded-lg object-cover" />
                                                        ) : (
                                                            <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400 text-xs">No img</div>
                                                        )}
                                                        <span className="font-medium text-gray-800 max-w-[180px] truncate">{product.name}</span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 capitalize text-gray-600">{product.category}</td>
                                                <td className="px-4 py-3"><span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs">{product.type}</span></td>
                                                <td className="px-4 py-3 font-medium">NPR {product.price}</td>
                                                <td className="px-4 py-3 text-gray-600">{product.seller?.name || '—'}</td>
                                                <td className="px-4 py-3 text-gray-600">{product.quantity ?? '—'}</td>
                                                <td className="px-4 py-3"><span className={`px-2 py-1 rounded-full text-xs font-medium ${badge.color}`}>{badge.label}</span></td>
                                                <td className="px-4 py-3 text-gray-500 text-xs">{new Date(product.createdAt).toLocaleDateString()}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-gray-50">
                            <span className="text-xs text-gray-500">Showing {(page - 1) * 20 + 1} to {Math.min(page * 20, pagination.total)} of {pagination.total}</span>
                            <div className="flex gap-1">
                                <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1 text-xs rounded border disabled:opacity-40 hover:bg-gray-100">Prev</button>
                                <span className="px-3 py-1 text-xs text-gray-600">Page {page} of {pagination.pages}</span>
                                <button disabled={page >= pagination.pages} onClick={() => setPage(p => p + 1)} className="px-3 py-1 text-xs rounded border disabled:opacity-40 hover:bg-gray-100">Next</button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Product Detail Modal */}
            {selectedProduct && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => { setSelectedProduct(null); setOrderStats(null); }}>
                    <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between rounded-t-2xl">
                            <h2 className="text-lg font-bold text-gray-800">Product Details</h2>
                            <button onClick={() => { setSelectedProduct(null); setOrderStats(null); }} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
                        </div>
                        {detailLoading ? (
                            <div className="p-10 text-center text-gray-500">Loading...</div>
                        ) : (
                            <div className="p-6 space-y-6">
                                {/* Product Info */}
                                <div className="flex gap-4">
                                    {selectedProduct.images[0] && (
                                        <img src={selectedProduct.images[0]} alt="" className="w-24 h-24 rounded-xl object-cover flex-shrink-0" />
                                    )}
                                    <div>
                                        <h3 className="text-xl font-bold text-gray-800">{selectedProduct.name}</h3>
                                        <p className="text-gray-500 text-sm mt-1 line-clamp-2">{selectedProduct.description}</p>
                                        <div className="flex gap-2 mt-2">
                                            <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs">{selectedProduct.type}</span>
                                            <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs capitalize">{selectedProduct.category}</span>
                                            {(() => { const b = getStatusBadge(selectedProduct.status, selectedProduct.isAvailable); return <span className={`px-2 py-0.5 rounded text-xs font-medium ${b.color}`}>{b.label}</span>; })()}
                                        </div>
                                    </div>
                                </div>

                                {/* Price & Details Grid */}
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <div className="text-xs text-gray-500">Price</div>
                                        <div className="text-sm font-bold text-[#2d5016]">NPR {selectedProduct.price}</div>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <div className="text-xs text-gray-500">Quantity</div>
                                        <div className="text-sm font-medium">{selectedProduct.quantity ?? '—'} {selectedProduct.unit || ''}</div>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <div className="text-xs text-gray-500">Rating</div>
                                        <div className="text-sm font-medium">⭐ {selectedProduct.averageRating.toFixed(1)} ({selectedProduct.numReviews})</div>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <div className="text-xs text-gray-500">Available</div>
                                        <div className={`text-sm font-medium ${selectedProduct.isAvailable ? 'text-green-600' : 'text-red-600'}`}>{selectedProduct.isAvailable ? 'Yes' : 'No'}</div>
                                    </div>
                                </div>

                                {/* Seller Info */}
                                {selectedProduct.seller && (
                                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                                        <div className="text-xs font-semibold text-blue-600 mb-1">Seller Information</div>
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <div className="text-sm font-medium text-gray-800">{selectedProduct.seller.name}</div>
                                                <div className="text-xs text-gray-500">{selectedProduct.seller.email}</div>
                                            </div>
                                            <button
                                                onClick={() => { setSelectedProduct(null); navigate('/admin/users'); }}
                                                className="text-xs px-3 py-1 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                                            >
                                                View Seller Profile
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* Rejection Reason */}
                                {selectedProduct.rejectionReason && (
                                    <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                                        <div className="text-xs font-semibold text-red-600">Rejection Reason</div>
                                        <div className="text-sm text-red-700 mt-1">{selectedProduct.rejectionReason}</div>
                                    </div>
                                )}

                                {/* Order Stats */}
                                {orderStats && (
                                    <div>
                                        <h4 className="text-sm font-semibold text-gray-700 mb-2">Order Statistics</h4>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="bg-gray-50 rounded-lg p-3 text-center">
                                                <div className="text-lg font-bold text-indigo-600">{orderStats.totalOrders}</div>
                                                <div className="text-[10px] text-gray-500">Total Orders</div>
                                            </div>
                                            <div className="bg-gray-50 rounded-lg p-3 text-center">
                                                <div className="text-lg font-bold text-green-600">{orderStats.totalSold}</div>
                                                <div className="text-[10px] text-gray-500">Total Sold</div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Actions */}
                                <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-200">
                                    {selectedProduct.isAvailable && selectedProduct.status !== 'rejected' && (
                                        <>
                                            <button onClick={() => handleModerate('remove')} disabled={actionLoading} className="px-3 py-2 bg-red-600 text-white rounded-lg text-xs font-medium hover:bg-red-700 disabled:opacity-50">
                                                🗑 Remove Product
                                            </button>
                                            <button onClick={() => handleModerate('make_unsalable')} disabled={actionLoading} className="px-3 py-2 bg-orange-500 text-white rounded-lg text-xs font-medium hover:bg-orange-600 disabled:opacity-50">
                                                🚫 Make Unsalable
                                            </button>
                                        </>
                                    )}
                                    {(!selectedProduct.isAvailable || selectedProduct.status === 'rejected') && (
                                        <button onClick={() => handleModerate('restore')} disabled={actionLoading} className="px-3 py-2 bg-green-600 text-white rounded-lg text-xs font-medium hover:bg-green-700 disabled:opacity-50">
                                            ✅ Restore Product
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminProductsPage;

import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import Message from '../../components/Message';

const VendorProducts: React.FC = () => {
    const [products, setProducts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [selectedProduct, setSelectedProduct] = useState<any | null>(null);
    const [restockModal, setRestockModal] = useState<{ open: boolean; product: any | null }>({ open: false, product: null });
    const [restockQty, setRestockQty] = useState('');
    const navigate = useNavigate();

    useEffect(() => {
        fetchProducts();
    }, []);

    const fetchProducts = async () => {
        try {
            const response = await api.get('/products/seller/my-products');
            if (response.data.success) {
                setProducts(response.data.data);
            }
        } catch (err) {
            setError('Failed to fetch products');
        } finally {
            setLoading(false);
        }
    };

    const deleteProduct = async (id: string) => {
        if (!window.confirm('Are you sure you want to delete this product? It will be soft-deleted and hidden from the marketplace.')) return;
        try {
            await api.delete(`/products/${id}`);
            setSelectedProduct(null);
            fetchProducts();
            setSuccess('Product deleted successfully');
            setTimeout(() => setSuccess(''), 3000);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to delete product');
        }
    };

    const toggleDisable = async (id: string, currentlyDisabled: boolean) => {
        try {
            await api.put(`/products/${id}/toggle-disable`);
            setSelectedProduct(null);
            fetchProducts();
            setSuccess(currentlyDisabled ? 'Product enabled successfully' : 'Product disabled successfully');
            setTimeout(() => setSuccess(''), 3000);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to toggle product status');
        }
    };

    const handleRestock = async () => {
        if (!restockModal.product || !restockQty) return;
        try {
            await api.put(`/products/${restockModal.product._id}`, {
                quantity: (restockModal.product.quantity || 0) + parseInt(restockQty),
            });
            setRestockModal({ open: false, product: null });
            setRestockQty('');
            setSelectedProduct(null);
            fetchProducts();
            setSuccess('Stock updated successfully');
            setTimeout(() => setSuccess(''), 3000);
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to update stock');
        }
    };

    const getStatusBadge = (product: any) => {
        if (product.isDeleted) return <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-gray-100 text-gray-500">Deleted</span>;
        if (product.isDisabled) return <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-orange-100 text-orange-800">Disabled</span>;
        if (product.status === 'verified') return <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">Verified</span>;
        if (product.status === 'rejected') return <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-red-100 text-red-800">Rejected</span>;
        return <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-yellow-100 text-yellow-800">Pending</span>;
    };

    if (loading) return <div className="page-shell text-center text-gray-500">Loading inventory...</div>;

    return (
        <div className="page-shell">
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Inventory</h1>
                    <p className="text-gray-500">Manage your products and stock levels.</p>
                </div>
                <Link
                    to="/vendor/products/create"
                    className="flex w-full items-center justify-center gap-2 rounded bg-[#2d5016] px-4 py-2 text-white no-underline hover:bg-[#1e3a0f] sm:w-auto"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                    Add Product
                </Link>
            </div>

            {error && <Message type="error" message={error} onClose={() => setError('')} />}
            {success && <Message type="success" message={success} onClose={() => setSuccess('')} />}

            <div className="overflow-hidden rounded-lg border border-[#dfe8d3] bg-white shadow-sm">
                <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] divide-y divide-gray-200">
                    <thead className="bg-[#f7faef]">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Product</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Price</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Stock</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Refundable</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Rating</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {products.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                                    No products found. Add your first product to start selling!
                                </td>
                            </tr>
                        ) : (
                            products.map((product) => (
                                <tr
                                    key={product._id}
                                    className={`hover:bg-gray-50 cursor-pointer ${product.isDisabled ? 'opacity-60' : ''} ${product.isDeleted ? 'opacity-40' : ''}`}
                                    onClick={() => setSelectedProduct(product)}
                                >
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="flex items-center">
                                            <div className="flex-shrink-0 h-10 w-10">
                                                <img
                                                    className="h-10 w-10 rounded object-cover bg-gray-100"
                                                    src={product.images?.[0] ? `http://localhost:5000/${product.images[0]}` : 'https://via.placeholder.com/40'}
                                                    alt=""
                                                />
                                            </div>
                                            <div className="ml-4">
                                                <div className="text-sm font-medium text-gray-900">{product.name}</div>
                                                <div className="text-xs text-gray-500">{product.type}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 capitalize">
                                        {product.category?.replace(/_/g, ' ')}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        Rs. {product.price}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span
                                            className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${(product.quantity || 0) === 0 ? 'bg-red-100 text-red-800' : (product.quantity || 0) < 10 ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}`}
                                        >
                                            {product.quantity || 0} {product.unit}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="flex flex-col gap-1">
                                            {getStatusBadge(product)}
                                            {product.status === 'rejected' && product.rejectionReason && (
                                                <span className="text-xs text-red-500 max-w-32 truncate" title={product.rejectionReason}>
                                                    {product.rejectionReason}
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                                        {product.isRefundable ? (
                                            <span className="text-green-600 font-medium">Yes</span>
                                        ) : (
                                            <span className="text-gray-400">No</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        <div className="flex items-center">
                                            <span className="text-yellow-400 mr-1">*</span>
                                            <span>{product.averageRating?.toFixed(1) || '0.0'} ({product.numReviews || 0})</span>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
                </div>
            </div>

            {/* Product Detail Modal */}
            {selectedProduct && (
                <div className="app-overlay z-50 flex items-center justify-center p-4" onClick={() => setSelectedProduct(null)}>
                    <div className="app-modal-panel max-h-[90vh] w-full max-w-2xl overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                        {/* Header */}
                        <div className="sticky top-0 z-10 flex items-center justify-between rounded-t-2xl border-b border-[#dfe8d3] bg-[#fbfcf6] px-6 py-4">
                            <h2 className="text-lg font-bold text-gray-800">Product Details</h2>
                            <button onClick={() => setSelectedProduct(null)}
                                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#e8eedc] text-2xl leading-none text-[#2d5016] transition-colors hover:bg-[#dbe7cb]">
                                &times;
                            </button>
                        </div>

                        <div className="p-6 space-y-6">
                            {/* Images */}
                            <div className="flex gap-3 overflow-x-auto">
                                {selectedProduct.images?.length > 0 ? (
                                    selectedProduct.images.map((img: string, i: number) => (
                                        <img key={i}
                                            src={`http://localhost:5000/${img}`}
                                            alt=""
                                            className="w-32 h-32 object-cover rounded-lg flex-shrink-0 bg-gray-100"
                                        />
                                    ))
                                ) : (
                                    <div className="w-32 h-32 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400 text-sm">No image</div>
                                )}
                            </div>

                            {/* Product Info */}
                            <div>
                                <h3 className="text-xl font-bold text-gray-800">{selectedProduct.name}</h3>
                                <p className="text-gray-500 text-sm mt-1">{selectedProduct.description}</p>
                            </div>

                            {/* Details Grid */}
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                <div className="rounded-xl border border-[#dfe8d3] bg-[#f4f8ec] p-3">
                                    <div className="text-xs text-gray-500">Price</div>
                                    <div className="font-bold text-[#2d5016]">Rs. {selectedProduct.price}</div>
                                </div>
                                <div className="rounded-xl border border-[#dfe8d3] bg-[#f4f8ec] p-3">
                                    <div className="text-xs text-gray-500">Stock</div>
                                    <div className="font-medium">{selectedProduct.quantity || 0} {selectedProduct.unit || 'units'}</div>
                                </div>
                                <div className="rounded-xl border border-[#dfe8d3] bg-[#f4f8ec] p-3">
                                    <div className="text-xs text-gray-500">Category</div>
                                    <div className="font-medium capitalize">{selectedProduct.category?.replace(/_/g, ' ')}</div>
                                </div>
                                <div className="rounded-xl border border-[#dfe8d3] bg-[#f4f8ec] p-3">
                                    <div className="text-xs text-gray-500">Type</div>
                                    <div className="font-medium">{selectedProduct.type}</div>
                                </div>
                                <div className="rounded-xl border border-[#dfe8d3] bg-[#f4f8ec] p-3">
                                    <div className="text-xs text-gray-500">Status</div>
                                    <div>{getStatusBadge(selectedProduct)}</div>
                                </div>
                                <div className="rounded-xl border border-[#dfe8d3] bg-[#f4f8ec] p-3">
                                    <div className="text-xs text-gray-500">Rating</div>
                                    <div className="font-medium">
                                        <span className="text-yellow-400">*</span> {selectedProduct.averageRating?.toFixed(1) || '0.0'} ({selectedProduct.numReviews || 0})
                                    </div>
                                </div>
                                <div className="rounded-xl border border-[#dfe8d3] bg-[#f4f8ec] p-3">
                                    <div className="text-xs text-gray-500">Refundable</div>
                                    <div className={`font-medium ${selectedProduct.isRefundable ? 'text-green-600' : 'text-gray-400'}`}>
                                        {selectedProduct.isRefundable ? 'Yes' : 'No'}
                                    </div>
                                </div>
                                {selectedProduct.priceB2B && (
                                    <div className="rounded-xl border border-[#dfe8d3] bg-[#f4f8ec] p-3">
                                        <div className="text-xs text-gray-500">B2B Price</div>
                                        <div className="font-medium">Rs. {selectedProduct.priceB2B}</div>
                                    </div>
                                )}
                            </div>

                            {/* Rejection reason if applicable */}
                            {selectedProduct.status === 'rejected' && selectedProduct.rejectionReason && (
                                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                                    <div className="text-xs font-semibold text-red-600">Rejection Reason</div>
                                    <div className="text-sm text-red-700 mt-1">{selectedProduct.rejectionReason}</div>
                                </div>
                            )}

                            {/* Action Buttons */}
                            {!selectedProduct.isDeleted && (
                                <div className="flex flex-col gap-3 border-t border-gray-200 pt-4 sm:flex-row sm:flex-wrap">
                                    <button
                                        onClick={() => { setSelectedProduct(null); navigate(`/vendor/market/product/${selectedProduct._id}`); }}
                                        className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 border-none cursor-pointer">
                                        View in Market
                                    </button>
                                    <button
                                        onClick={() => { setSelectedProduct(null); navigate(`/vendor/products/edit/${selectedProduct._id}`); }}
                                        className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 border-none cursor-pointer">
                                        Edit
                                    </button>
                                    <button
                                        onClick={() => setRestockModal({ open: true, product: selectedProduct })}
                                        className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 border-none cursor-pointer">
                                        Restock
                                    </button>
                                    <button
                                        onClick={() => { toggleDisable(selectedProduct._id, selectedProduct.isDisabled); }}
                                        className={`px-4 py-2 rounded-lg text-sm font-medium border-none cursor-pointer ${
                                            selectedProduct.isDisabled
                                                ? 'bg-green-100 text-green-700 hover:bg-green-200'
                                                : 'bg-orange-100 text-orange-700 hover:bg-orange-200'
                                        }`}>
                                        {selectedProduct.isDisabled ? 'Enable' : 'Disable'}
                                    </button>
                                    <button
                                        onClick={() => deleteProduct(selectedProduct._id)}
                                        className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 border-none cursor-pointer">
                                        Delete
                                    </button>
                                </div>
                            )}
                            {selectedProduct.isDeleted && (
                                <div className="pt-4 border-t border-gray-200">
                                    <p className="text-sm text-gray-500 italic">This product has been deleted and is no longer visible in the marketplace.</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Restock Modal */}
            {restockModal.open && restockModal.product && (
                <div className="app-overlay z-[60] flex items-center justify-center p-4" onClick={() => setRestockModal({ open: false, product: null })}>
                    <div className="app-modal-panel w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
                        <h3 className="mb-4 text-lg font-bold text-[#2d5016]">Restock: {restockModal.product.name}</h3>
                        <p className="text-sm text-gray-500 mb-4">Current stock: {restockModal.product.quantity || 0} {restockModal.product.unit || 'units'}</p>
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Add Quantity</label>
                            <input
                                type="number"
                                min="1"
                                value={restockQty}
                                onChange={(e) => setRestockQty(e.target.value)}
                                className="w-full rounded-xl border border-[#cad8bb] px-3 py-2.5 shadow-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10"
                                placeholder="Enter quantity to add"
                            />
                        </div>
                        {restockQty && parseInt(restockQty) > 0 && (
                            <p className="text-sm text-green-600 mb-4">
                                New stock will be: {(restockModal.product.quantity || 0) + parseInt(restockQty)} {restockModal.product.unit || 'units'}
                            </p>
                        )}
                        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                            <button
                                onClick={() => setRestockModal({ open: false, product: null })}
                                className="rounded-xl bg-[#e5ebda] px-4 py-2 text-[#304823] transition-colors hover:bg-[#d7e3ca]"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleRestock}
                                disabled={!restockQty || parseInt(restockQty) <= 0}
                                className="px-4 py-2 bg-[#2d5016] text-white rounded hover:bg-[#1e3a0f] cursor-pointer border-none disabled:opacity-50"
                            >
                                Update Stock
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default VendorProducts;

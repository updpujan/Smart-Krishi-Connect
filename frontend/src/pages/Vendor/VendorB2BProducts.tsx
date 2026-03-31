import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import Message from '../../components/Message';

// Type for grouped product
interface GroupedProduct {
    _id: string;
    name: string;
    count: number;
    lowestPrice: number;
    highestPrice: number;
    sampleImage: string | null;
    category: string;
    type: string;
    totalQuantity: number;
    minOrderQty?: number;
}

const VendorB2BMarket: React.FC = () => {
    const [groupedProducts, setGroupedProducts] = useState<GroupedProduct[]>([]);
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState({
        category: '',
        search: '',
    });
    const [successMessage, setSuccessMessage] = useState('');

    useEffect(() => {
        fetchGroupedProducts();
    }, [filters]);

    const fetchGroupedProducts = async () => {
        try {
            const params = new URLSearchParams();
            if (filters.category) params.append('category', filters.category);
            if (filters.search) params.append('search', filters.search);

            const response = await api.get(`/products/b2b/grouped?${params.toString()}`);
            if (response.data.success) {
                setGroupedProducts(response.data.data);
            }
        } catch (error) {
            console.error('Error fetching B2B products:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return <div className="text-center py-16 text-gray-600">Loading...</div>;
    }

    return (
        <div className="page-shell">
            <div className="mb-8">
                <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-[#2d5016] text-3xl font-bold">B2B Market</h1>
                        <p className="text-gray-600 text-sm">Browse business-to-business products from all vendors</p>
                    </div>
                </div>

                {successMessage && <Message type="success" message={successMessage} onClose={() => setSuccessMessage('')} />}

                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    <input
                        type="text"
                        placeholder="Search B2B products..."
                        value={filters.search}
                        onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                        className="min-w-0 w-full flex-1 rounded border border-gray-300 px-3 py-2 text-base"
                    />
                    <select
                        value={filters.category}
                        onChange={(e) => setFilters({ ...filters, category: e.target.value })}
                        className="w-full rounded border border-gray-300 px-3 py-2 text-base sm:w-auto sm:min-w-[11rem]"
                    >
                        <option value="">All Categories</option>
                        <option value="seeds">Seeds</option>
                        <option value="fertilizers">Fertilizers</option>
                        <option value="pesticides_crop_protection">Pesticides &amp; Crop Protection</option>
                        <option value="farm_machinery">Farm Machinery</option>
                        <option value="farm_equipment">Farm Equipment</option>
                        <option value="fruits">Fruits</option>
                        <option value="vegetables">Vegetables</option>
                        <option value="grains_cereals">Grains &amp; Cereals</option>
                        <option value="pulses_oilseeds">Pulses &amp; Oilseeds</option>
                        <option value="spices_herbs">Spices &amp; Herbs</option>
                        <option value="other">Other</option>
                    </select>
                </div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded p-4 mb-8">
                <div className="flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-blue-800 text-sm">This is the B2B marketplace. Products here are available for bulk/wholesale orders from businesses.</p>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {groupedProducts.length === 0 ? (
                    <div className="col-span-full text-center py-16 text-gray-600">No B2B products found</div>
                ) : (
                    groupedProducts.map((product) => (
                        <Link
                            key={product._id}
                            to={`/vendor/b2b-market/group/${encodeURIComponent(product.name)}`}
                            className="bg-white rounded-lg overflow-hidden shadow-md transition-all hover:-translate-y-1 hover:shadow-lg no-underline text-inherit block border-2 border-blue-100"
                        >
                            {product.sampleImage ? (
                                <img src={`http://localhost:5000/${product.sampleImage}`} alt={product.name} className="w-full h-48 object-cover" />
                            ) : (
                                <div className="w-full h-48 bg-gradient-to-br from-blue-100 to-blue-200 flex items-center justify-center">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                    </svg>
                                </div>
                            )}
                            <div className="p-4">
                                <h3 className="text-[#2d5016] mb-2 text-lg font-semibold">{product.name}</h3>

                                <div className="flex items-center gap-2 mb-3">
                                    <span className={`px-2 py-1 rounded text-xs font-medium capitalize ${product.category === 'seeds' ? 'bg-green-100 text-green-800' :
                                            product.category === 'fertilizers' ? 'bg-amber-100 text-amber-800' :
                                                product.category === 'pesticides_crop_protection' ? 'bg-red-100 text-red-800' :
                                                    product.category === 'farm_equipment' ? 'bg-blue-100 text-blue-800' :
                                                        product.category === 'farm_machinery' ? 'bg-purple-100 text-purple-800' :
                                                            'bg-gray-100 text-gray-800'
                                        }`}>{product.category.replace(/_/g, ' ')}</span>
                                </div>

                                <div className="mb-3">
                                    {product.lowestPrice === product.highestPrice ? (
                                        <span className="text-xl font-bold text-[#2d5016]">Rs. {product.lowestPrice}</span>
                                    ) : (
                                        <span className="text-xl font-bold text-[#2d5016]">
                                            Rs. {product.lowestPrice} - {product.highestPrice}
                                        </span>
                                    )}
                                </div>

                                {product.minOrderQty && (
                                    <div className="text-sm text-gray-500 mb-2">
                                        Min. Order: {product.minOrderQty} units
                                    </div>
                                )}

                                <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                                    <div className="flex items-center gap-2">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                                        </svg>
                                        <span className="text-sm text-gray-600">
                                            {product.count} {product.count === 1 ? 'vendor' : 'vendors'}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1 text-[#2d5016]">
                                        <span className="text-sm font-medium">View All</span>
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                        </svg>
                                    </div>
                                </div>
                            </div>
                        </Link>
                    ))
                )}
            </div>
        </div>
    );
};

export default VendorB2BMarket;

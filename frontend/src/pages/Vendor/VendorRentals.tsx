import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import Message from '../../components/Message';

// Type for grouped rental product
interface GroupedRentalProduct {
    _id: string;
    name: string;
    count: number;
    lowestPricePerHour: number;
    highestPricePerHour: number;
    lowestPricePerDay: number;
    highestPricePerDay: number;
    sampleImage: string | null;
    category: string;
    type: string;
}

const VendorRentalMarket: React.FC = () => {
    const [groupedProducts, setGroupedProducts] = useState<GroupedRentalProduct[]>([]);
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

            const response = await api.get(`/products/rentals/grouped?${params.toString()}`);
            if (response.data.success) {
                setGroupedProducts(response.data.data);
            }
        } catch (error) {
            console.error('Error fetching rental products:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return <div className="text-center py-16 text-gray-600">Loading...</div>;
    }

    return (
        <div className="p-8 max-w-7xl mx-auto">
            <div className="mb-8">
                <div className="flex justify-between items-center mb-4 flex-col sm:flex-row gap-4">
                    <div>
                        <h1 className="text-[#2d5016] text-3xl font-bold">Rental Market</h1>
                        <p className="text-gray-600 text-sm">Browse rental equipment from all vendors</p>
                    </div>
                </div>

                {successMessage && <Message type="success" message={successMessage} onClose={() => setSuccessMessage('')} />}

                <div className="flex gap-4 flex-wrap">
                    <input
                        type="text"
                        placeholder="Search rental equipment..."
                        value={filters.search}
                        onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                        className="px-3 py-2 border border-gray-300 rounded text-base flex-1 min-w-[200px]"
                    />
                    <select
                        value={filters.category}
                        onChange={(e) => setFilters({ ...filters, category: e.target.value })}
                        className="px-3 py-2 border border-gray-300 rounded text-base min-w-[150px]"
                    >
                        <option value="">All Categories</option>
                        <option value="equipment">Equipment</option>
                        <option value="machinery">Machinery</option>
                        <option value="tools">Tools</option>
                        <option value="other">Other</option>
                    </select>
                </div>
            </div>

            <div className="bg-orange-50 border border-orange-200 rounded p-4 mb-8">
                <div className="flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-orange-800 text-sm">Rental Market - Rent agricultural equipment by the hour or day from trusted vendors.</p>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                {groupedProducts.length === 0 ? (
                    <div className="col-span-full text-center py-16 text-gray-600">No rental equipment found</div>
                ) : (
                    groupedProducts.map((product) => (
                        <Link
                            key={product._id}
                            to={`/vendor/rental-market/group/${encodeURIComponent(product.name)}`}
                            className="bg-white rounded-lg overflow-hidden shadow-md transition-all hover:-translate-y-1 hover:shadow-lg no-underline text-inherit block border-2 border-orange-100"
                        >
                            {product.sampleImage ? (
                                <img src={`http://localhost:5000/${product.sampleImage}`} alt={product.name} className="w-full h-48 object-cover" />
                            ) : (
                                <div className="w-full h-48 bg-gradient-to-br from-orange-100 to-orange-200 flex items-center justify-center">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-orange-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                            )}
                            <div className="p-4">
                                <h3 className="text-[#2d5016] mb-2 text-lg font-semibold">{product.name}</h3>

                                <div className="flex items-center gap-2 mb-3">
                                    <span className="px-2 py-1 rounded text-xs font-medium bg-orange-100 text-orange-800">Rental</span>
                                    <span className={`px-2 py-1 rounded text-xs font-medium capitalize ${product.category === 'equipment' ? 'bg-blue-100 text-blue-800' :
                                            product.category === 'machinery' ? 'bg-purple-100 text-purple-800' :
                                                product.category === 'tools' ? 'bg-green-100 text-green-800' :
                                                    'bg-gray-100 text-gray-800'
                                        }`}>{product.category}</span>
                                </div>

                                <div className="mb-3 space-y-1">
                                    {product.lowestPricePerHour && (
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm text-gray-500">Per Hour:</span>
                                            {product.lowestPricePerHour === product.highestPricePerHour ? (
                                                <span className="text-sm font-bold text-[#2d5016]">Rs. {product.lowestPricePerHour}</span>
                                            ) : (
                                                <span className="text-sm font-bold text-[#2d5016]">
                                                    Rs. {product.lowestPricePerHour} - {product.highestPricePerHour}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                    {product.lowestPricePerDay && (
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm text-gray-500">Per Day:</span>
                                            {product.lowestPricePerDay === product.highestPricePerDay ? (
                                                <span className="text-lg font-bold text-[#2d5016]">Rs. {product.lowestPricePerDay}</span>
                                            ) : (
                                                <span className="text-lg font-bold text-[#2d5016]">
                                                    Rs. {product.lowestPricePerDay} - {product.highestPricePerDay}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>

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

export default VendorRentalMarket;

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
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
}

interface MarketplaceProps {
  isVendorView?: boolean;
}

const Marketplace: React.FC<MarketplaceProps> = ({ isVendorView = false }) => {
  const [groupedProducts, setGroupedProducts] = useState<GroupedProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    category: '',
    type: '',
    search: '',
  });
  const [successMessage, setSuccessMessage] = useState('');
  const [cartError, setCartError] = useState('');
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    fetchGroupedProducts();
  }, [filters]);

  const fetchGroupedProducts = async () => {
    try {
      const params = new URLSearchParams();
      if (filters.category) params.append('category', filters.category);
      if (filters.type) params.append('type', filters.type);
      if (filters.search) params.append('search', filters.search);

      const response = await api.get(`/products/grouped?${params.toString()}`);
      if (response.data.success) {
        setGroupedProducts(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-16 text-gray-600">Loading...</div>;
  }

  const canCreateProduct = isAuthenticated && user && (user.roles.includes('farmer') || user.roles.includes('organization'));

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="mb-8">
        <div className="flex justify-between items-center mb-4 flex-col sm:flex-row gap-4">
          <h1 className="text-[#2d5016] text-3xl font-bold">Marketplace</h1>
          {canCreateProduct && !isVendorView && (
            <Link
              to="/marketplace/create"
              className="bg-[#2d5016] text-white px-6 py-3 rounded no-underline transition-colors hover:bg-[#4a7c2a] whitespace-nowrap"
            >
              + Add Product
            </Link>
          )}
          <div className="flex gap-2">
            <Link
              to="/cart"
              className="bg-white text-[#2d5016] border border-[#2d5016] px-4 py-2 rounded flex items-center gap-2 no-underline hover:bg-green-50"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <span className="font-medium hidden sm:inline">Cart</span>
            </Link>
          </div>
        </div>

        {successMessage && <Message type="success" message={successMessage} onClose={() => setSuccessMessage('')} />}
        {cartError && <Message type="error" message={cartError} onClose={() => setCartError('')} />}

        <div className="flex gap-4 flex-wrap">
          <input
            type="text"
            placeholder="Search products..."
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
            <option value="seeds">Seeds</option>
            <option value="fertilizers">Fertilizers</option>
            <option value="pesticides">Pesticides</option>
            <option value="equipment">Equipment</option>
            <option value="machinery">Machinery</option>
            <option value="other">Other</option>
          </select>
          <select
            value={filters.type}
            onChange={(e) => setFilters({ ...filters, type: e.target.value })}
            className="px-3 py-2 border border-gray-300 rounded text-base min-w-[150px]"
          >
            <option value="">All Types</option>
            <option value="B2B">B2B</option>
            <option value="B2C">B2C</option>
            <option value="rental">Rental</option>
          </select>
        </div>
      </div>

      {!isAuthenticated && (
        <div className="bg-blue-50 border border-blue-200 rounded p-4 mb-8 text-center">
          <p>Please <Link to="/login" className="text-[#2d5016] font-medium hover:underline">login</Link> to purchase products</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
        {groupedProducts.length === 0 ? (
          <div className="col-span-full text-center py-16 text-gray-600">No products found</div>
        ) : (
          groupedProducts.map((product) => (
            <Link
              key={product._id}
              to={isVendorView ? `/vendor/market/group/${encodeURIComponent(product.name)}` : `/marketplace/group/${encodeURIComponent(product.name)}`}
              className="bg-white rounded-lg overflow-hidden shadow-md transition-all hover:-translate-y-1 hover:shadow-lg no-underline text-inherit block"
            >
              {product.sampleImage ? (
                <img src={`http://localhost:5000/${product.sampleImage}`} alt={product.name} className="w-full h-48 object-cover" />
              ) : (
                <div className="w-full h-48 bg-gradient-to-br from-green-100 to-green-200 flex items-center justify-center">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                  </svg>
                </div>
              )}
              <div className="p-4">
                <h3 className="text-[#2d5016] mb-2 text-lg font-semibold">{product.name}</h3>

                <div className="flex items-center gap-2 mb-3">
                  <span className={`px-2 py-1 rounded text-xs font-medium capitalize ${product.category === 'seeds' ? 'bg-green-100 text-green-800' :
                    product.category === 'fertilizers' ? 'bg-amber-100 text-amber-800' :
                      product.category === 'pesticides' ? 'bg-red-100 text-red-800' :
                        product.category === 'equipment' ? 'bg-blue-100 text-blue-800' :
                          product.category === 'machinery' ? 'bg-purple-100 text-purple-800' :
                            'bg-gray-100 text-gray-800'
                    }`}>{product.category}</span>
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

export default Marketplace;

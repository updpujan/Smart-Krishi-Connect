import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { Product } from '../../types';
import ReportButton from '../../components/Report/ReportButton';

const Marketplace: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    category: '',
    type: '',
    search: '',
  });
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    fetchProducts();
  }, [filters]);

  const fetchProducts = async () => {
    try {
      const params = new URLSearchParams();
      if (filters.category) params.append('category', filters.category);
      if (filters.type) params.append('type', filters.type);
      if (filters.search) params.append('search', filters.search);

      const response = await api.get(`/products?${params.toString()}`);
      if (response.data.success) {
        setProducts(response.data.data);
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
          {canCreateProduct && (
            <Link
              to="/marketplace/create"
              className="bg-[#2d5016] text-white px-6 py-3 rounded no-underline transition-colors hover:bg-[#4a7c2a] whitespace-nowrap"
            >
              + Add Product
            </Link>
          )}
        </div>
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
        {products.length === 0 ? (
          <div className="col-span-full text-center py-16 text-gray-600">No products found</div>
        ) : (
          products.map((product) => (
            <div key={product._id} className="bg-white rounded-lg overflow-hidden shadow-md transition-all hover:-translate-y-1 hover:shadow-lg">
              <Link to={`/marketplace/${product._id}`} className="no-underline text-inherit">
                {product.images.length > 0 && (
                  <img src={`http://localhost:5000/${product.images[0]}`} alt={product.name} className="w-full h-48 object-cover" />
                )}
                <div className="p-4">
                  <h3 className="text-[#2d5016] mb-2 text-lg font-semibold">{product.name}</h3>
                  <p className="text-gray-600 text-sm mb-4 line-clamp-2">{product.description.substring(0, 100)}...</p>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xl font-bold text-[#2d5016]">Rs. {product.price}</span>
                    <span className={`px-3 py-1 rounded text-xs font-medium ${
                      product.type === 'B2B' ? 'bg-blue-100 text-blue-800' :
                      product.type === 'B2C' ? 'bg-green-100 text-green-800' :
                      'bg-yellow-100 text-yellow-800'
                    }`}>{product.type}</span>
                  </div>
                  {product.type === 'rental' && product.rentalInfo && (
                    <div className="flex gap-4 mb-2 text-sm text-gray-600">
                      {product.rentalInfo.pricePerHour && (
                        <span>Rs. {product.rentalInfo.pricePerHour}/hour</span>
                      )}
                      {product.rentalInfo.pricePerDay && (
                        <span>Rs. {product.rentalInfo.pricePerDay}/day</span>
                      )}
                    </div>
                  )}
                  <div className="flex justify-between items-center mt-2">
                    <span className="text-sm text-gray-500">Seller: {typeof product.seller === 'object' ? product.seller.name : 'Unknown'}</span>
                    <ReportButton
                      referenceType="product"
                      referenceId={product._id}
                      reportedUser={typeof product.seller === 'object' ? product.seller._id : undefined}
                      variant="icon"
                      className="text-xs"
                    />
                  </div>
                </div>
              </Link>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Marketplace;

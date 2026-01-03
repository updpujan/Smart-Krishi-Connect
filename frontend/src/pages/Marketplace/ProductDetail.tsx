import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import { Product } from '../../types';
import Message from '../../components/Message';
import ReportButton from '../../components/Report/ReportButton';

const ProductDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, isAuthenticated } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [showMessage, setShowMessage] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  useEffect(() => {
    fetchProduct();
  }, [id]);

  const fetchProduct = async () => {
    try {
      const response = await api.get(`/products/${id}`);
      if (response.data.success) {
        setProduct(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching product:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleBuy = async () => {
    if (!isAuthenticated) {
      setError('Please login to purchase products');
      return;
    }

    // For now, just show a message. In a real app, this would integrate with a payment system
    setMessage('Purchase functionality will be implemented soon. Please contact the seller directly.');
    setShowMessage(true);
  };

  if (loading) {
    return <div className="text-center py-16 text-gray-600">Loading...</div>;
  }

  if (!product) {
    return <div className="text-center py-16 text-gray-600">Product not found</div>;
  }

  const isProductSeller = isAuthenticated && user && product && (
    (typeof product.seller === 'object' && product.seller._id === user._id) ||
    (typeof product.seller === 'string' && product.seller === user._id)
  );

  return (
    <div className="p-8 max-w-6xl mx-auto">
      {showMessage && (
        <Message
          message={message}
          type="success"
          onClose={() => setShowMessage(false)}
        />
      )}

      <div className="mb-6">
        <Link to="/marketplace" className="text-[#2d5016] hover:underline mb-4 inline-block">← Back to Marketplace</Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Product Images */}
        <div>
          {product.images.length > 0 ? (
            <div>
              <img
                src={`http://localhost:5000/${product.images[selectedImageIndex]}`}
                alt={product.name}
                className="w-full h-96 object-cover rounded-lg mb-4"
              />
              {product.images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto">
                  {product.images.map((image, index) => (
                    <img
                      key={index}
                      src={`http://localhost:5000/${image}`}
                      alt={`${product.name} ${index + 1}`}
                      onClick={() => setSelectedImageIndex(index)}
                      className={`w-20 h-20 object-cover rounded cursor-pointer border-2 ${
                        selectedImageIndex === index ? 'border-[#2d5016]' : 'border-gray-300'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="w-full h-96 bg-gray-200 rounded-lg flex items-center justify-center">
              <span className="text-gray-400">No image available</span>
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="bg-white p-8 rounded-lg shadow-md">
          <div className="flex justify-between items-start mb-4">
            <h1 className="text-[#2d5016] text-3xl font-bold flex-1">{product.name}</h1>
            <span className={`px-3 py-1 rounded text-sm font-medium ml-4 ${
              product.type === 'B2B' ? 'bg-blue-100 text-blue-800' :
              product.type === 'B2C' ? 'bg-green-100 text-green-800' :
              'bg-yellow-100 text-yellow-800'
            }`}>{product.type}</span>
          </div>

          <div className="mb-6">
            <p className="text-3xl font-bold text-[#2d5016] mb-2">Rs. {product.price}</p>
            {product.type === 'rental' && product.rentalInfo && (
              <div className="flex gap-4 text-sm text-gray-600 mb-2">
                {product.rentalInfo.pricePerHour && (
                  <span>Rs. {product.rentalInfo.pricePerHour}/hour</span>
                )}
                {product.rentalInfo.pricePerDay && (
                  <span>Rs. {product.rentalInfo.pricePerDay}/day</span>
                )}
              </div>
            )}
            {product.quantity && (
              <p className="text-gray-600">
                <strong>Available:</strong> {product.quantity} {product.unit || 'units'}
              </p>
            )}
          </div>

          <div className="mb-6">
            <p className="text-gray-600 leading-relaxed whitespace-pre-wrap">{product.description}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div>
              <strong className="text-gray-700">Category:</strong>
              <p className="text-gray-600 capitalize">{product.category}</p>
            </div>
            {product.location && (product.location.city || product.location.district) && (
              <div>
                <strong className="text-gray-700">Location:</strong>
                <p className="text-gray-600">{product.location.city || product.location.district}</p>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-gray-200 mb-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-gray-600">
                  <strong>Seller:</strong> {typeof product.seller === 'object' ? product.seller.name : 'Unknown'}
                  {typeof product.seller === 'object' && product.seller.organizationName && ` (${product.seller.organizationName})`}
                </p>
                {typeof product.seller === 'object' && product.seller.email && (
                  <p className="text-gray-600 text-sm mt-1">
                    <strong>Email:</strong> {product.seller.email}
                  </p>
                )}
                {typeof product.seller === 'object' && product.seller.phone && (
                  <p className="text-gray-600 text-sm mt-1">
                    <strong>Phone:</strong> {product.seller.phone}
                  </p>
                )}
              </div>
              <ReportButton
                referenceType="product"
                referenceId={product._id}
                reportedUser={typeof product.seller === 'object' ? product.seller._id : undefined}
                variant="link"
              />
            </div>
          </div>

          {!isProductSeller && (
            <>
              {isAuthenticated ? (
                <div>
                  {error && <div className="text-red-500 mb-4 p-3 bg-red-50 rounded">{error}</div>}
                  <button
                    onClick={handleBuy}
                    disabled={!product.isAvailable}
                    className={`w-full px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors ${
                      product.isAvailable
                        ? 'bg-green-500 text-white hover:bg-green-600'
                        : 'bg-gray-400 text-white cursor-not-allowed'
                    }`}
                  >
                    {product.isAvailable ? 'Buy Now' : 'Out of Stock'}
                  </button>
                </div>
              ) : (
                <div className="bg-blue-50 border border-blue-200 rounded p-4 text-center">
                  <p>Please <Link to="/login" className="text-[#2d5016] font-medium hover:underline">login</Link> to purchase this product</p>
                </div>
              )}
            </>
          )}

          {isProductSeller && (
            <div className="bg-gray-50 border border-gray-200 rounded p-4 text-center">
              <p className="text-gray-600">This is your product</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;



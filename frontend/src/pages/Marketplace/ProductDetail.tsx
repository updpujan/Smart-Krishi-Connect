import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import { Product } from '../../types';
import Message from '../../components/Message';
import ReportButton from '../../components/Report/ReportButton';

interface ProductDetailProps {
  isVendorView?: boolean;
}

const ProductDetail: React.FC<ProductDetailProps> = ({ isVendorView = false }) => {
  const { id } = useParams<{ id: string }>();
  const { user, isAuthenticated } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [showMessage, setShowMessage] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [reviews, setReviews] = useState<any[]>([]);
  const [userRating, setUserRating] = useState(5);
  const [userComment, setUserComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');
  const [quantity, setQuantity] = useState(1);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const reviewOrderId = searchParams.get('orderId');

  const isBuyerView = location.pathname.startsWith('/buyer');

  useEffect(() => {
    fetchProduct();
  }, [id]);

  const handleAddToCart = async () => {
    if (!isAuthenticated) {
      setError('Please login to add items to cart');
      return;
    }
    if (!product) return;

    try {
      const response = await api.post('/cart', {
        productId: product._id,
        quantity: quantity
      });

      if (response.data.success) {
        setMessage(`Added ${quantity} item(s) to cart successfully!`);
        setShowMessage(true);
      }
    } catch (err: any) {
      console.error('Add to cart error:', err);
      setError(err.response?.data?.message || 'Failed to add item to cart');
    }
  };

  const fetchProduct = async () => {
    try {
      const response = await api.get(`/products/${id}`);
      if (response.data.success) {
        const productData = response.data.data;
        setProduct(productData);
        // Set initial quantity to B2B minimum if applicable
        if (productData.type === 'B2B' && productData.minQuantityB2B) {
          setQuantity(productData.minQuantityB2B);
        }
      }
    } catch (error) {
      console.error('Error fetching product:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) fetchReviews();
  }, [id]);

  const fetchReviews = async () => {
    try {
      const response = await api.get(`/products/${id}/reviews`);
      if (response.data.success) {
        setReviews(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching reviews:', error);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return;

    try {
      await api.post(`/products/${id}/reviews`, {
        rating: userRating,
        comment: userComment,
        orderId: reviewOrderId
      });
      setReviewSuccess('Review submitted successfully!');
      setUserComment('');
      fetchReviews(); // Refresh reviews
      fetchProduct(); // Refresh product avg rating
    } catch (err: any) {
      setReviewError(err.response?.data?.message || 'Failed to submit review');
    }
  };

  const handleStartChat = async () => {
    if (!isAuthenticated) {
      setError('Please login to chat with seller');
      return;
    }

    try {
      const sellerId = typeof product?.seller === 'object' ? product.seller._id : product?.seller;
      const response = await api.post('/chat/conversations', { recipientId: sellerId });
      if (response.data.success) {
        // Navigate to the correct messages page based on current route
        const messagesPath = location.pathname.startsWith('/vendor') ? '/vendor/messages' : location.pathname.startsWith('/buyer') ? '/buyer/messages' : '/messages';
        navigate(messagesPath, {
          state: {
            conversationId: response.data.data._id,
            conversation: response.data.data
          }
        });
      }
    } catch (err) {
      console.error('Failed to start chat', err);
      setError('Failed to start chat');
    }
  };


  const handleBuy = async () => {
    if (!isAuthenticated) {
      setError('Please login to purchase products');
      return;
    }
    if (!product) return;

    try {
      await api.post('/cart', {
        productId: product._id,
        quantity: quantity,
      });

      const cartPath = location.pathname.startsWith('/vendor')
        ? '/vendor/cart'
        : isBuyerView
        ? '/buyer/cart'
        : '/cart';
      navigate(cartPath);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to add item to cart');
    }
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
    <div className="page-shell 2xl:text-[1.03rem]">
      {showMessage && (
        <Message
          message={message}
          type="success"
          onClose={() => setShowMessage(false)}
        />
      )}

      <div className="mb-6">
        <Link to={isVendorView ? "/vendor/market" : isBuyerView ? "/buyer/marketplace" : "/marketplace"} className="text-[#2d5016] hover:underline mb-4 inline-block">← Back to Marketplace</Link>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-8 lg:grid-cols-2 2xl:gap-10">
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
                      className={`w-20 h-20 object-cover rounded cursor-pointer border-2 ${selectedImageIndex === index ? 'border-[#2d5016]' : 'border-gray-300'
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
        <div className="rounded-lg bg-white p-8 shadow-md 2xl:p-10">
          <div className="flex justify-between items-start mb-4">
            <h1 className="flex-1 text-3xl font-bold text-[#2d5016] 2xl:text-4xl">{product.name}</h1>
          </div>

          <div className="mb-6">
            <p className="mb-2 text-3xl font-bold text-[#2d5016] 2xl:text-4xl">Rs. {product.finalPrice || product.price}</p>
            {product.serviceCharge ? (
              <p className="text-sm text-gray-600">Includes service charge: Rs. {product.serviceCharge.toFixed(2)}</p>
            ) : null}
            {product.type === 'B2B' && product.priceB2B && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mt-2">
                <div className="flex items-center gap-2 mb-1">
                  <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2 py-0.5 rounded">B2B Price</span>
                  <span className="text-lg font-bold text-blue-700">Rs. {product.priceB2B}</span>
                </div>
                {product.minQuantityB2B && (
                  <p className="text-sm text-blue-600">Minimum order: {product.minQuantityB2B} {product.unit || 'units'}</p>
                )}
              </div>
            )}
            {product.quantity !== undefined && product.quantity <= 10 && product.quantity > 0 && (
              <p className="text-orange-600 mt-2 font-medium">
                ⚠ Low Stock
              </p>
            )}
            {product.quantity !== undefined && product.quantity === 0 && (
              <p className="text-red-600 mt-2 font-medium">
                Out of Stock
              </p>
            )}
          </div>

          <div className="mb-6">
            <p className="text-gray-600 leading-relaxed whitespace-pre-wrap">{product.description}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div>
              <strong className="text-gray-700">Category:</strong>
              <p className="text-gray-600 capitalize">{product.category.replace(/_/g, ' ')}</p>
            </div>
            <div>
              <strong className="text-gray-700">Refund Policy:</strong>
              {(product as any).isRefundable ? (
                <p className="text-green-600 font-medium">✓ Refundable within 3 days of delivery</p>
              ) : (
                <p className="text-gray-500">✗ Non-refundable</p>
              )}
            </div>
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

                  {/* Quantity Selector */}
                  <div className="mb-4 flex items-center gap-4 flex-wrap">
                    <label className="font-medium text-gray-700">Quantity:</label>
                    <div className="flex items-center border border-gray-300 rounded">
                      <button
                        className="px-3 py-1 bg-gray-100 border-r border-gray-300 hover:bg-gray-200"
                        onClick={() => {
                          const minQty = product.type === 'B2B' && product.minQuantityB2B ? product.minQuantityB2B : 1;
                          setQuantity(Math.max(minQty, quantity - 1));
                        }}
                      >-</button>
                      <input
                        type="number"
                        min={product.type === 'B2B' && product.minQuantityB2B ? product.minQuantityB2B : 1}
                        max={product.quantity || 1}
                        value={quantity}
                        onChange={(e) => {
                          const minQty = product.type === 'B2B' && product.minQuantityB2B ? product.minQuantityB2B : 1;
                          setQuantity(Math.max(minQty, Math.min(parseInt(e.target.value) || minQty, product.quantity || 1)));
                        }}
                        className="w-16 text-center py-1 focus:outline-none"
                      />
                      <button
                        className="px-3 py-1 bg-gray-100 border-l border-gray-300 hover:bg-gray-200"
                        onClick={() => setQuantity(Math.min(product.quantity || 1, quantity + 1))}
                      >+</button>
                    </div>
                    <span className="text-sm text-gray-500">
                      {product.quantity && product.quantity > 10
                        ? ''
                        : product.quantity && product.quantity > 0
                          ? '⚠ Low Stock'
                          : 'Out of stock'}
                    </span>
                    {product.type === 'B2B' && product.minQuantityB2B && (
                      <span className="text-sm text-blue-600 font-medium">
                        (Min order: {product.minQuantityB2B})
                      </span>
                    )}
                  </div>

                  <div className="flex gap-4 mb-3">
                    <button
                      onClick={handleAddToCart}
                      disabled={!product.isAvailable || (product.quantity || 0) <= 0}
                      className={`flex-1 px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors ${product.isAvailable && (product.quantity || 0) > 0
                        ? 'bg-[#2d5016] text-white hover:bg-[#1e3a0f]'
                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        }`}
                    >
                      {product.isAvailable && (product.quantity || 0) > 0 ? 'Add to Cart' : 'Out of Stock'}
                    </button>
                    <button
                      onClick={handleBuy}
                      disabled={!product.isAvailable || (product.quantity || 0) <= 0}
                      className={`flex-1 px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors ${product.isAvailable && (product.quantity || 0) > 0
                        ? 'bg-orange-500 text-white hover:bg-orange-600'
                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        }`}
                    >
                      Buy Now
                    </button>
                  </div>
                  <button
                    onClick={handleStartChat}
                    className="w-full mt-3 px-6 py-3 rounded border border-[#2d5016] text-[#2d5016] bg-white hover:bg-gray-50 cursor-pointer font-medium transition-colors"
                  >
                    Chat with Seller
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

      {/* Reviews Section */}
      <div className="bg-white p-8 rounded-lg shadow-md mb-8">
        <h2 className="text-2xl font-bold text-gray-800 mb-6">Reviews ({reviews.length})</h2>

        {/* Write Review - only shown when user navigates from purchase history with orderId */}
        {isAuthenticated && !isProductSeller && reviewOrderId && (
          <div className="mb-8 p-6 bg-gray-50 rounded-lg">
            <h3 className="text-lg font-semibold mb-2">Write a Review</h3>
            <p className="text-sm text-gray-500 mb-4">You can only review products you've purchased, within 3 days of delivery.</p>
            {reviewError && <div className="text-red-500 mb-2 p-2 bg-red-50 rounded text-sm">{reviewError}</div>}
            {reviewSuccess && <div className="text-green-500 mb-2 p-2 bg-green-50 rounded text-sm">{reviewSuccess}</div>}
            <form onSubmit={handleSubmitReview}>
              <div className="mb-4">
                <label className="block text-gray-700 mb-2">Rating</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setUserRating(star)}
                      className={`text-2xl focus:outline-none ${star <= userRating ? 'text-yellow-400' : 'text-gray-300'}`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
              <div className="mb-4">
                <label className="block text-gray-700 mb-2">Comment</label>
                <textarea
                  value={userComment}
                  onChange={(e) => setUserComment(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded focus:ring-[#2d5016] focus:border-[#2d5016]"
                  rows={3}
                  required
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-[#2d5016] text-white rounded hover:bg-[#1e3a0f]"
              >
                Submit Review
              </button>
            </form>
          </div>
        )}

        {/* Reviews List */}
        <div className="space-y-6">
          {reviews.length > 0 ? (
            reviews.map((review: any) => (
              <div key={review._id} className="border-b border-gray-100 pb-6 last:border-0 last:pb-0">
                <div className="flex items-center gap-3 mb-2">
                  <img
                    src={review.user.avatar ? `http://localhost:5000/${review.user.avatar}` : 'https://via.placeholder.com/32'}
                    alt={review.user.name}
                    className="w-8 h-8 rounded-full object-cover"
                  />
                  <div>
                    <h4 className="font-semibold text-gray-900">{review.user.name}</h4>
                    <div className="flex text-yellow-400 text-sm">
                      {[...Array(5)].map((_, i) => (
                        <span key={i}>{i < review.rating ? '★' : '☆'}</span>
                      ))}
                    </div>
                  </div>
                  <span className="text-gray-400 text-sm ml-auto">
                    {new Date(review.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-gray-600">{review.comment}</p>
              </div>
            ))
          ) : (
            <p className="text-gray-500 italic">No reviews yet. Be the first to review!</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;


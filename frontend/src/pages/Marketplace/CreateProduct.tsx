import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import Message from '../../components/Message';

const CreateProduct: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isVendorPortal = location.pathname.startsWith('/vendor');
  const backPath = isVendorPortal ? '/vendor/products' : '/marketplace';
  const [showMessage, setShowMessage] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editProductId, setEditProductId] = useState<string | null>(null);
  const [existingImages, setExistingImages] = useState<string[]>([]);

  // Autocomplete state
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const suggestionRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    category: '',
    customCategory: '',
    type: '',
    quantity: '',
    unit: '',
    priceB2B: '',
    minQuantityB2B: '',
    isRefundable: false,
  });

  // Check if we're in edit mode (URL like /vendor/products/edit/:id)
  useEffect(() => {
    const pathParts = location.pathname.split('/');
    const editIndex = pathParts.indexOf('edit');
    if (editIndex !== -1 && pathParts[editIndex + 1]) {
      const productId = pathParts[editIndex + 1];
      setIsEditMode(true);
      setEditProductId(productId);
      loadProduct(productId);
    }
  }, [location.pathname]);

  const loadProduct = async (productId: string) => {
    try {
      const response = await api.get(`/products/${productId}`);
      if (response.data.success) {
        const p = response.data.data;
        setFormData({
          name: p.name || '',
          description: p.description || '',
          price: p.price?.toString() || '',
          category: p.category || '',
          customCategory: '',
          type: p.type || '',
          quantity: p.quantity?.toString() || '',
          unit: p.unit || '',
          priceB2B: p.priceB2B?.toString() || '',
          minQuantityB2B: p.minQuantityB2B?.toString() || '',
          isRefundable: p.isRefundable || false,
        });
        setExistingImages(p.images || []);
      }
    } catch (err) {
      setError('Failed to load product for editing');
    }
  };

  // Debounced fetch for product name suggestions
  useEffect(() => {
    const fetchSuggestions = async () => {
      if (formData.name.length < 1) {
        setSuggestions([]);
        setShowSuggestions(false);
        return;
      }

      setIsLoadingSuggestions(true);
      try {
        const response = await api.get(`/products/suggestions?query=${encodeURIComponent(formData.name)}`);
        if (response.data.success) {
          setSuggestions(response.data.data);
          setShowSuggestions(response.data.data.length > 0);
        }
      } catch (err) {
        console.error('Failed to fetch suggestions:', err);
        setSuggestions([]);
      } finally {
        setIsLoadingSuggestions(false);
      }
    };

    const debounceTimer = setTimeout(fetchSuggestions, 300);
    return () => clearTimeout(debounceTimer);
  }, [formData.name]);

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        suggestionRef.current &&
        !suggestionRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
        setHighlightedIndex(-1);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Handle suggestion selection
  const handleSelectSuggestion = useCallback((suggestion: string) => {
    setFormData(prev => ({ ...prev, name: suggestion }));
    setShowSuggestions(false);
    setHighlightedIndex(-1);
    inputRef.current?.focus();
  }, []);

  // Handle keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex(prev =>
          prev < suggestions.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex(prev =>
          prev > 0 ? prev - 1 : suggestions.length - 1
        );
        break;
      case 'Enter':
        if (highlightedIndex >= 0 && highlightedIndex < suggestions.length) {
          e.preventDefault();
          handleSelectSuggestion(suggestions[highlightedIndex]);
        }
        break;
      case 'Escape':
        setShowSuggestions(false);
        setHighlightedIndex(-1);
        break;
    }
  }, [showSuggestions, suggestions, highlightedIndex, handleSelectSuggestion]);


  // Calculate service charge and final price for preview
  const calculateServiceCharge = (price: number) => {
    if (!price || price <= 0) return 0;
    return Number((10 + price * 0.005).toFixed(2));
  };

  const calculateFinalPrice = (price: number) => {
    if (!price || price <= 0) return 0;
    return Number((price + calculateServiceCharge(price)).toFixed(2));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      const totalFiles = images.length + newFiles.length;
      if (totalFiles > 5) {
        setError('Maximum 5 images allowed');
        return;
      }
      setImages(prev => [...prev, ...newFiles]);
    }
  };

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!user?.roles.includes('farmer') && !user?.roles.includes('organization')) {
      setError('Only farmers and organizations can create products');
      return;
    }

    if (images.length === 0 && !isEditMode) {
      setError('Please upload at least one product image');
      return;
    }

    try {
      const productData: any = {
        name: formData.name,
        description: formData.description,
        price: parseFloat(formData.price),
        category: formData.category,
        type: formData.type,
        isRefundable: formData.isRefundable,
      };

      // If category is "other", send customCategory
      if (formData.category === 'other' && formData.customCategory) {
        productData.customCategory = formData.customCategory;
      }

      // location removed
      if (formData.quantity) productData.quantity = parseInt(formData.quantity);
      if (formData.unit) productData.unit = formData.unit;

      if (formData.type === 'B2B') {
        if (formData.priceB2B) productData.priceB2B = parseFloat(formData.priceB2B);
        if (formData.minQuantityB2B) productData.minQuantityB2B = parseInt(formData.minQuantityB2B);
      }

      const formDataToSend = new FormData();
      Object.keys(productData).forEach(key => {
        if (typeof productData[key] === 'object') {
          formDataToSend.append(key, JSON.stringify(productData[key]));
        } else {
          formDataToSend.append(key, productData[key]);
        }
      });

      images.forEach((image) => {
        formDataToSend.append('images', image);
      });

      let response;
      if (isEditMode && editProductId) {
        response = await api.put(`/products/${editProductId}`, formDataToSend, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });
      } else {
        response = await api.post('/products', formDataToSend, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });
      }

      if (response.data.success) {
        setMessage(isEditMode ? 'Product updated successfully! It will be re-verified by admin.' : 'Product created successfully!');
        setShowMessage(true);
        setTimeout(() => {
          navigate(backPath);
        }, 2000);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create product');
    }
  };

  if (!user?.roles.includes('farmer') && !user?.roles.includes('organization')) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded p-4 text-center">
          <h2 className="text-red-800 mb-2 text-xl font-bold">Access Denied</h2>
          <p className="text-red-600">Only farmers and organizations can create products. Apply for these roles in your profile.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      {showMessage && (
        <Message
          message={message}
          type="success"
          onClose={() => {
            setShowMessage(false);
            navigate(backPath);
          }}
        />
      )}
      <div className="mb-8">
        <h1 className="text-[#2d5016] mb-2 text-3xl font-bold">{isEditMode ? 'Edit Product' : 'Add Product'}</h1>
        <p className="text-gray-600">{isEditMode ? 'Update your product details. Editing will require re-verification by admin.' : 'List your product for sale in the marketplace'}</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-lg shadow-md">
        <div className="mb-6 relative">
          <label className="block mb-2 text-gray-700 font-medium">Product Name *</label>
          <div className="relative">
            <input
              ref={inputRef}
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
              required
              autoComplete="off"
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
              placeholder="e.g., Organic Wheat Seeds"
            />
            {isLoadingSuggestions && (
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                <div className="w-4 h-4 border-2 border-gray-300 border-t-[#2d5016] rounded-full animate-spin"></div>
              </div>
            )}
          </div>

          {/* Suggestions Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div
              ref={suggestionRef}
              className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto"
            >
              {suggestions.map((suggestion, index) => (
                <div
                  key={index}
                  onClick={() => handleSelectSuggestion(suggestion)}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  className={`px-4 py-3 cursor-pointer transition-colors ${index === highlightedIndex
                    ? 'bg-[#2d5016] text-white'
                    : 'hover:bg-gray-100 text-gray-700'
                    }`}
                >
                  {suggestion}
                </div>
              ))}
            </div>
          )}
        </div>


        <div className="mb-6">
          <label className="block mb-2 text-gray-700 font-medium">Description *</label>
          <textarea
            name="description"
            value={formData.description}
            onChange={handleChange}
            required
            rows={6}
            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
            placeholder="Describe your product in detail..."
          />
        </div>

        {/* Type Selection - Right after Description */}
        <div className="mb-6">
          <label className="block mb-2 text-gray-700 font-medium">Product Type *</label>
          <p className="text-sm text-gray-500 mb-3">Choose how you want to sell this product</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className={`flex items-center p-4 border-2 rounded-lg cursor-pointer transition-all ${formData.type === 'B2C' ? 'border-[#2d5016] bg-green-50' : 'border-gray-200 hover:border-gray-300'}`}>
              <input
                type="radio"
                name="type"
                value="B2C"
                checked={formData.type === 'B2C'}
                onChange={handleChange}
                className="mr-3"
              />
              <div>
                <div className="font-medium text-gray-700">B2C</div>
                <div className="text-xs text-gray-500">Direct to consumers</div>
              </div>
            </label>
            <label className={`flex items-center p-4 border-2 rounded-lg cursor-pointer transition-all ${formData.type === 'B2B' ? 'border-[#2d5016] bg-green-50' : 'border-gray-200 hover:border-gray-300'}`}>
              <input
                type="radio"
                name="type"
                value="B2B"
                checked={formData.type === 'B2B'}
                onChange={handleChange}
                className="mr-3"
              />
              <div>
                <div className="font-medium text-gray-700">B2B</div>
                <div className="text-xs text-gray-500">Business to business</div>
              </div>
            </label>
          </div>
        </div>

        {/* Category */}
        <div className="mb-6">
          <label className="block mb-2 text-gray-700 font-medium">Category *</label>
          <select
            name="category"
            value={formData.category}
            onChange={handleChange}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
          >
            <option value="">Select category</option>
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

        {/* Custom category input when "other" is selected */}
        {formData.category === 'other' && (
          <div className="mb-6">
            <label className="block mb-2 text-gray-700 font-medium">Custom Category *</label>
            <input
              type="text"
              name="customCategory"
              value={formData.customCategory}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
              placeholder="Enter your custom category"
            />
          </div>
        )}

        {/* B2C-specific fields */}
        {formData.type === 'B2C' && (
          <div className="mb-6 p-4 bg-green-50 rounded border border-green-200">
            <h3 className="text-gray-700 mb-4 font-medium">B2C Product Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block mb-2 text-gray-700 font-medium">Price per Unit (Rs.) *</label>
                <input
                  type="number"
                  name="price"
                  value={formData.price}
                  onChange={handleChange}
                  required
                  min="0"
                  step="0.01"
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block mb-2 text-gray-700 font-medium">Unit</label>
                <input
                  type="text"
                  name="unit"
                  value={formData.unit}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                  placeholder="e.g., kg, pieces (optional)"
                />
              </div>
              <div>
                <label className="block mb-2 text-gray-700 font-medium">Total Stock *</label>
                <input
                  type="number"
                  name="quantity"
                  value={formData.quantity}
                  onChange={handleChange}
                  required
                  min="0"
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                  placeholder="e.g., 100"
                />
              </div>
            </div>
            {/* Service Charge & Final Price Preview */}
            {formData.price && parseFloat(formData.price) > 0 && (
              <div className="mt-4 p-3 bg-white rounded border border-green-300">
                <h4 className="text-sm font-semibold text-gray-700 mb-2">Pricing Breakdown</h4>
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Your Price (Base):</span>
                  <span>Rs. {parseFloat(formData.price)}</span>
                </div>
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Service Charge (0.5% + Rs. 10):</span>
                  <span>Rs. {calculateServiceCharge(parseFloat(formData.price))}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-[#2d5016] border-t border-green-200 mt-2 pt-2">
                  <span>Buyer Sees (Final Price):</span>
                  <span>Rs. {calculateFinalPrice(parseFloat(formData.price))}</span>
                </div>
                <p className="text-xs text-gray-500 mt-2">You earn only the base price. Service charge goes to the platform.</p>
              </div>
            )}
          </div>
        )}

        {/* B2B-specific fields */}
        {formData.type === 'B2B' && (
          <div className="mb-6 p-4 bg-blue-50 rounded border border-blue-200">
            <h3 className="text-gray-700 mb-4 font-medium">B2B Product Details</h3>
            <p className="text-sm text-gray-500 mb-4">B2B products are only visible to registered businesses in the B2B section.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block mb-2 text-gray-700 font-medium">Price per Unit (Rs.) *</label>
                <input
                  type="number"
                  name="price"
                  value={formData.price}
                  onChange={handleChange}
                  required
                  min="0"
                  step="0.01"
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block mb-2 text-gray-700 font-medium">Unit</label>
                <input
                  type="text"
                  name="unit"
                  value={formData.unit}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                  placeholder="e.g., kg, pieces (optional)"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block mb-2 text-gray-700 font-medium">Total Stock *</label>
                <input
                  type="number"
                  name="quantity"
                  value={formData.quantity}
                  onChange={handleChange}
                  required
                  min="0"
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                  placeholder="e.g., 100"
                />
              </div>
              <div>
                <label className="block mb-2 text-gray-700 font-medium">Minimum Order Quantity *</label>
                <input
                  type="number"
                  name="minQuantityB2B"
                  value={formData.minQuantityB2B}
                  onChange={handleChange}
                  required
                  min="1"
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                  placeholder="e.g., 50"
                />
                <p className="text-xs text-gray-400 mt-1">Minimum quantity for orders</p>
              </div>
            </div>
            {/* Service Charge & Final Price Preview for B2B */}
            {formData.price && parseFloat(formData.price) > 0 && (
              <div className="mt-4 p-3 bg-white rounded border border-blue-300">
                <h4 className="text-sm font-semibold text-gray-700 mb-2">Pricing Breakdown</h4>
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Your Price (Base):</span>
                  <span>Rs. {parseFloat(formData.price)}</span>
                </div>
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Service Charge (0.5% + Rs. 10):</span>
                  <span>Rs. {calculateServiceCharge(parseFloat(formData.price))}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-[#2d5016] border-t border-blue-200 mt-2 pt-2">
                  <span>Buyer Sees (Final Price):</span>
                  <span>Rs. {calculateFinalPrice(parseFloat(formData.price))}</span>
                </div>
                <p className="text-xs text-gray-500 mt-2">You earn only the base price. Service charge goes to the platform.</p>
              </div>
            )}
          </div>
        )}

        {/* Refundable Option */}
        <div className="mb-6 p-4 bg-gray-50 rounded border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <label className="block text-gray-700 font-medium">Refundable Product</label>
              <p className="text-sm text-gray-500 mt-1">Allow buyers to request refunds for this product after delivery</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isRefundable}
                onChange={(e) => setFormData({ ...formData, isRefundable: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#2d5016]"></div>
            </label>
          </div>
        </div>

        {/* Existing Images (Edit Mode) */}
        {isEditMode && existingImages.length > 0 && (
          <div className="mb-4">
            <label className="block mb-2 text-gray-700 font-medium">Current Images</label>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {existingImages.map((img, index) => (
                <div key={index} className="relative">
                  <img
                    src={`http://localhost:5000/${img}`}
                    alt={`Existing ${index + 1}`}
                    className="w-full h-24 object-cover rounded-lg border border-gray-200"
                  />
                </div>
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-2">Upload new images to replace existing ones, or leave empty to keep current images.</p>
          </div>
        )}

        <div className="mb-6">
          <label className="block mb-2 text-gray-700 font-medium">Product Images (Max 5) {!isEditMode && '*'}</label>
          <p className="text-sm text-gray-500 mb-3">Add at least one high-quality image of your product</p>

          {/* Drag & Drop Area */}
          {images.length < 5 && (
            <div
              className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-[#2d5016] transition-colors cursor-pointer bg-gray-50"
              onClick={() => document.getElementById('product-images')?.click()}
            >
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <p className="mt-2 text-sm text-gray-600">Click to upload product images</p>
              <p className="text-xs text-gray-400">PNG, JPG, WEBP up to 10MB each ({5 - images.length} remaining)</p>
              <input
                id="product-images"
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageChange}
                className="hidden"
              />
            </div>
          )}

          {/* Image Previews */}
          {images.length > 0 && (
            <div className="mt-4 grid grid-cols-2 md:grid-cols-5 gap-4">
              {images.map((image, index) => (
                <div key={index} className="relative group">
                  <img
                    src={URL.createObjectURL(image)}
                    alt={`Preview ${index + 1}`}
                    className="w-full h-24 object-cover rounded-lg border border-gray-200"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center text-sm hover:bg-red-600 transition-colors border-none cursor-pointer shadow-md"
                  >
                    ×
                  </button>
                  <p className="text-xs text-gray-500 mt-1 truncate">{image.name}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {error && <div className="text-red-500 mb-4 p-3 bg-red-50 rounded">{error}</div>}

        <div className="flex gap-4">
          <button type="submit" className="bg-[#2d5016] text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-[#4a7c2a]">
            {isEditMode ? 'Update Product' : 'Add Product'}
          </button>
          <button
            type="button"
            onClick={() => navigate(backPath)}
            className="bg-gray-500 text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-gray-600"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateProduct;



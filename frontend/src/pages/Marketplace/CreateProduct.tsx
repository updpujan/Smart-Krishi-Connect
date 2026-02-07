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
    type: '',
    quantity: '',
    unit: '',
    city: '',
    district: '',
    pricePerHour: '',
    pricePerDay: '',
    priceB2B: '',
    minQuantityB2B: '',
  });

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

    try {
      const productData: any = {
        name: formData.name,
        description: formData.description,
        price: parseFloat(formData.price),
        category: formData.category,
        type: formData.type,
        location: {},
      };

      if (formData.city) productData.location.city = formData.city;
      if (formData.district) productData.location.district = formData.district;
      if (formData.quantity) productData.quantity = parseInt(formData.quantity);
      if (formData.unit) productData.unit = formData.unit;

      if (formData.type === 'rental') {
        productData.rentalInfo = {};
        if (formData.pricePerHour) productData.rentalInfo.pricePerHour = parseFloat(formData.pricePerHour);
        if (formData.pricePerDay) productData.rentalInfo.pricePerDay = parseFloat(formData.pricePerDay);
      }

      if (formData.type === 'B2B') {
        if (formData.priceB2B) productData.priceB2B = parseFloat(formData.priceB2B);
        if (formData.minQuantityB2B) productData.minQuantityB2B = parseInt(formData.minQuantityB2B);
      }

      const formDataToSend = new FormData();
      Object.keys(productData).forEach(key => {
        if (key === 'location' || key === 'rentalInfo') {
          formDataToSend.append(key, JSON.stringify(productData[key]));
        } else {
          formDataToSend.append(key, productData[key]);
        }
      });

      images.forEach((image) => {
        formDataToSend.append('images', image);
      });

      const response = await api.post('/products', formDataToSend, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data.success) {
        setMessage('Product created successfully!');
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
        <h1 className="text-[#2d5016] mb-2 text-3xl font-bold">Add Product</h1>
        <p className="text-gray-600">List your product for sale in the marketplace</p>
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
            <label className={`flex items-center p-4 border-2 rounded-lg cursor-pointer transition-all ${formData.type === 'rental' ? 'border-[#2d5016] bg-green-50' : 'border-gray-200 hover:border-gray-300'}`}>
              <input
                type="radio"
                name="type"
                value="rental"
                checked={formData.type === 'rental'}
                onChange={handleChange}
                className="mr-3"
              />
              <div>
                <div className="font-medium text-gray-700">Rental</div>
                <div className="text-xs text-gray-500">Equipment for rent</div>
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
            <option value="pesticides">Pesticides</option>
            <option value="equipment">Equipment</option>
            <option value="machinery">Machinery</option>
            <option value="other">Other</option>
          </select>
        </div>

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
                <label className="block mb-2 text-gray-700 font-medium">Unit *</label>
                <input
                  type="text"
                  name="unit"
                  value={formData.unit}
                  onChange={handleChange}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                  placeholder="e.g., kg, pieces"
                />
              </div>
              <div>
                <label className="block mb-2 text-gray-700 font-medium">Total Quantity *</label>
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
                <label className="block mb-2 text-gray-700 font-medium">Unit *</label>
                <input
                  type="text"
                  name="unit"
                  value={formData.unit}
                  onChange={handleChange}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                  placeholder="e.g., kg, pieces"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block mb-2 text-gray-700 font-medium">Total Quantity *</label>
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
          </div>
        )}

        {/* Rental-specific fields */}
        {formData.type === 'rental' && (
          <div className="mb-6 p-4 bg-orange-50 rounded border border-orange-200">
            <h3 className="text-gray-700 mb-4 font-medium">Rental Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block mb-2 text-gray-700 font-medium">Price per Hour (Rs.)</label>
                <input
                  type="number"
                  name="pricePerHour"
                  value={formData.pricePerHour}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block mb-2 text-gray-700 font-medium">Price per Day (Rs.) *</label>
                <input
                  type="number"
                  name="pricePerDay"
                  value={formData.pricePerDay}
                  onChange={handleChange}
                  required
                  min="0"
                  step="0.01"
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                  placeholder="0.00"
                />
              </div>
            </div>
            <div className="mt-4">
              <label className="block mb-2 text-gray-700 font-medium">Base Price (Rs.) *</label>
              <input
                type="number"
                name="price"
                value={formData.price}
                onChange={handleChange}
                required
                min="0"
                step="0.01"
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                placeholder="Display price for listing"
              />
              <p className="text-xs text-gray-400 mt-1">This price is shown in the product listing</p>
            </div>
          </div>
        )}



        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div>
            <label className="block mb-2 text-gray-700 font-medium">City</label>
            <input
              type="text"
              name="city"
              value={formData.city}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
            />
          </div>
          <div>
            <label className="block mb-2 text-gray-700 font-medium">District</label>
            <input
              type="text"
              name="district"
              value={formData.district}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
            />
          </div>
        </div>

        <div className="mb-6">
          <label className="block mb-2 text-gray-700 font-medium">Product Images (Max 5)</label>
          <p className="text-sm text-gray-500 mb-3">Add high-quality images of your product</p>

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
            Add Product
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



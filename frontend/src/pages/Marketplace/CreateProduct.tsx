import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import Message from '../../components/Message';

const CreateProduct: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [showMessage, setShowMessage] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [images, setImages] = useState<File[]>([]);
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
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      if (filesArray.length > 5) {
        setError('Maximum 5 images allowed');
        return;
      }
      setImages(filesArray);
    }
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
          navigate('/marketplace');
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
            navigate('/marketplace');
          }}
        />
      )}
      <div className="mb-8">
        <h1 className="text-[#2d5016] mb-2 text-3xl font-bold">Add Product</h1>
        <p className="text-gray-600">List your product for sale in the marketplace</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-lg shadow-md">
        <div className="mb-6">
          <label className="block mb-2 text-gray-700 font-medium">Product Name *</label>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
            placeholder="e.g., Organic Wheat Seeds"
          />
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div>
            <label className="block mb-2 text-gray-700 font-medium">Price (Rs.) *</label>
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
        </div>

        <div className="mb-6">
          <label className="block mb-2 text-gray-700 font-medium">Type *</label>
          <select
            name="type"
            value={formData.type}
            onChange={handleChange}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
          >
            <option value="">Select type</option>
            <option value="B2B">B2B (Business to Business)</option>
            <option value="B2C">B2C (Business to Consumer)</option>
            <option value="rental">Rental</option>
          </select>
        </div>

        {formData.type === 'rental' && (
          <div className="mb-6 p-4 bg-gray-50 rounded">
            <h3 className="text-gray-700 mb-4 font-medium">Rental Information</h3>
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
                />
              </div>
              <div>
                <label className="block mb-2 text-gray-700 font-medium">Price per Day (Rs.)</label>
                <input
                  type="number"
                  name="pricePerDay"
                  value={formData.pricePerDay}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                />
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div>
            <label className="block mb-2 text-gray-700 font-medium">Quantity</label>
            <input
              type="number"
              name="quantity"
              value={formData.quantity}
              onChange={handleChange}
              min="0"
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
              placeholder="e.g., 100"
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
              placeholder="e.g., kg, pieces, bags"
            />
          </div>
        </div>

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
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={handleImageChange}
            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
          />
          {images.length > 0 && (
            <p className="text-sm text-gray-600 mt-2">{images.length} image(s) selected</p>
          )}
        </div>

        {error && <div className="text-red-500 mb-4 p-3 bg-red-50 rounded">{error}</div>}

        <div className="flex gap-4">
          <button type="submit" className="bg-[#2d5016] text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-[#4a7c2a]">
            Add Product
          </button>
          <button
            type="button"
            onClick={() => navigate('/marketplace')}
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



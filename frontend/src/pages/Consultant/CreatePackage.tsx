import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { ExpertPackage } from '../../types';
import { confirmDialog } from '@/lib/confirm-dialog';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';

const CreatePackage: React.FC = () => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    duration: '1',
    expertise: [] as string[],
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [expertiseInput, setExpertiseInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [existingPackages, setExistingPackages] = useState<ExpertPackage[]>([]);
  const [editingPackageId, setEditingPackageId] = useState<string | null>(null);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    fetchExistingPackages();
  }, []);

  const fetchExistingPackages = async () => {
    try {
      if (user?._id) {
        const response = await api.get(`/packages/expert/${user._id}`);
        if (response.data.success && response.data.data) {
          setExistingPackages(Array.isArray(response.data.data) ? response.data.data : [response.data.data]);
        }
      }
    } catch (error: any) {
      if (error.response?.status !== 404) {
        console.error('Error fetching existing packages:', error);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const data = new FormData();
      data.append('title', formData.title);
      data.append('description', formData.description);
      data.append('price', formData.price);
      data.append('duration', formData.duration);
      data.append('expertise', JSON.stringify(formData.expertise));
      if (imageFile) {
        data.append('image', imageFile);
      }

      if (editingPackageId) {
        const response = await api.put(`/packages/${editingPackageId}`, data, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        if (response.data.success) {
          showSuccessToast('Package updated successfully.');
          resetForm();
          fetchExistingPackages();
        }
      } else {
        const response = await api.post('/packages', data, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        if (response.data.success) {
          showSuccessToast('Package created successfully.');
          resetForm();
          fetchExistingPackages();
        }
      }
    } catch (error: any) {
      console.error('Error saving package:', error);
      showErrorToast(error.response?.data?.message || 'Failed to save package.');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setEditingPackageId(null);
    setFormData({
      title: '',
      description: '',
      price: '',
      duration: '1',
      expertise: [],
    });
    setImageFile(null);
    setImagePreview(null);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleAddExpertise = () => {
    if (expertiseInput.trim() && !formData.expertise.includes(expertiseInput.trim())) {
      setFormData({
        ...formData,
        expertise: [...formData.expertise, expertiseInput.trim()],
      });
      setExpertiseInput('');
    }
  };

  const handleRemoveExpertise = (index: number) => {
    setFormData({
      ...formData,
      expertise: formData.expertise.filter((_, i) => i !== index),
    });
  };

  if (!user || !user.roles.includes('expert')) {
    return (
      <div className="p-8 max-w-4xl mx-auto text-center">
        <h2 className="text-2xl font-bold text-red-600 mb-4">Access Denied</h2>
        <p>Only experts can create packages.</p>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-4">
        <h1 className="text-[#2d5016] text-3xl font-bold mb-2">
          {editingPackageId ? 'Edit Package' : 'Create Package'}
        </h1>
        <p className="text-gray-600 mb-4">
          You can create up to 5 packages. You currently have {existingPackages.length} package(s).
        </p>
        {existingPackages.length >= 5 && (
          <div className="bg-yellow-50 border border-yellow-200 rounded p-4 mb-4">
            <p className="text-yellow-800">
              You have reached the maximum limit of 5 packages. Please delete or deactivate an existing package to create a new one.
            </p>
          </div>
        )}
      </div>

      {/* Existing Packages */}
      {existingPackages.length > 0 && (
        <div className="bg-white p-6 rounded-lg shadow-md mb-6">
          <h2 className="text-xl font-semibold mb-4">Your Packages ({existingPackages.length}/5)</h2>
          <div className="space-y-4">
            {existingPackages.map((pkg) => (
              <div key={pkg._id} className="border border-gray-200 rounded p-4">
                <div className="flex justify-between items-start">
                  <div className="flex gap-4 flex-1">
                    {pkg.image && (
                      <img
                        src={pkg.image.startsWith('http') ? pkg.image : `http://localhost:5000${pkg.image}`}
                        alt={pkg.title}
                        className="w-20 h-20 object-cover rounded"
                      />
                    )}
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">{pkg.title}</h3>
                      <p className="text-gray-600 text-sm mb-2 line-clamp-2">{pkg.description}</p>
                      <div className="flex items-center gap-4 text-sm">
                        <span className="font-semibold text-[#2d5016]">
                          NRS {pkg.price.toLocaleString()}
                        </span>
                        <span className="text-gray-500">Duration: {pkg.duration} hour(s)</span>
                        {pkg.averageRating && pkg.averageRating > 0 && (
                          <span className="text-yellow-500">
                            ★ {pkg.averageRating.toFixed(1)} ({pkg.totalRatings} reviews)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2 ml-4">
                    <button
                      onClick={() => {
                        setEditingPackageId(pkg._id);
                        setFormData({
                          title: pkg.title,
                          description: pkg.description,
                          price: pkg.price.toString(),
                          duration: pkg.duration.toString(),
                          expertise: pkg.expertise || [],
                        });
                        if (pkg.image) {
                          setImagePreview(pkg.image.startsWith('http') ? pkg.image : `http://localhost:5000${pkg.image}`);
                        }
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="bg-blue-500 text-white px-4 py-2 rounded text-sm hover:bg-blue-600"
                    >
                      Edit
                    </button>
                    <button
                      onClick={async () => {
                        if (!(await confirmDialog({
                          title: 'Delete this package?',
                          description: 'The package will be removed from your expert offerings.',
                          confirmLabel: 'Delete package',
                          variant: 'destructive',
                        }))) {
                          return;
                        }

                        try {
                          await api.delete(`/packages/${pkg._id}`);
                          showSuccessToast('Package deleted successfully.');
                          if (editingPackageId === pkg._id) {
                            resetForm();
                          }
                          fetchExistingPackages();
                        } catch (error: any) {
                          showErrorToast(error.response?.data?.message || 'Failed to delete package.');
                        }
                      }}
                      className="bg-red-500 text-white px-4 py-2 rounded text-sm hover:bg-red-600"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow-md">
        <div className="mb-4">
          <label className="block text-gray-700 font-medium mb-2">Title *</label>
          <input
            type="text"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            className="w-full px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#2d5016]"
            required
          />
        </div>

        <div className="mb-4">
          <label className="block text-gray-700 font-medium mb-2">Description *</label>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className="w-full px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#2d5016]"
            rows={6}
            required
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-gray-700 font-medium mb-2">Price (NRS) *</label>
            <input
              type="number"
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#2d5016]"
              min="0"
              step="0.01"
              required
            />
          </div>
          <div>
            <label className="block text-gray-700 font-medium mb-2">Currency</label>
            <input
              type="text"
              value="NRS"
              disabled
              className="w-full px-4 py-2 border border-gray-200 rounded bg-gray-100 text-gray-600 cursor-not-allowed"
            />
          </div>
          <div>
            <label className="block text-gray-700 font-medium mb-2">Duration (hours) *</label>
            <input
              type="number"
              value={formData.duration}
              onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#2d5016]"
              min="1"
              required
            />
          </div>
        </div>

        {/* Package Image */}
        <div className="mb-4">
          <label className="block text-gray-700 font-medium mb-2">Package Image</label>
          <input
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            className="w-full px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#2d5016]"
          />
          {imagePreview && (
            <div className="mt-2">
              <img src={imagePreview} alt="Preview" className="w-32 h-32 object-cover rounded border" />
            </div>
          )}
        </div>

        <div className="mb-4">
          <label className="block text-gray-700 font-medium mb-2">Areas of Expertise</label>
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={expertiseInput}
              onChange={(e) => setExpertiseInput(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddExpertise();
                }
              }}
              placeholder="Add expertise area"
              className="flex-1 px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-[#2d5016]"
            />
            <button
              type="button"
              onClick={handleAddExpertise}
              className="bg-[#2d5016] text-white px-4 py-2 rounded hover:bg-[#4a7c2a]"
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {formData.expertise.map((skill, index) => (
              <span
                key={index}
                className="bg-green-100 text-green-800 px-3 py-1 rounded text-sm flex items-center gap-2"
              >
                {skill}
                <button
                  type="button"
                  onClick={() => handleRemoveExpertise(index)}
                  className="text-green-800 hover:text-red-600"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="flex gap-4">
          <button
            type="submit"
            disabled={loading || (!editingPackageId && existingPackages.length >= 5)}
            className="bg-[#2d5016] text-white px-6 py-2 rounded hover:bg-[#4a7c2a] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (editingPackageId ? 'Updating...' : 'Creating...') : (editingPackageId ? 'Update Package' : 'Create Package')}
          </button>
          {editingPackageId && (
            <button
              type="button"
              onClick={resetForm}
              className="bg-gray-300 text-gray-700 px-6 py-2 rounded hover:bg-gray-400"
            >
              Cancel Edit
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/consultant')}
            className="bg-gray-300 text-gray-700 px-6 py-2 rounded hover:bg-gray-400"
          >
            Back to Packages
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreatePackage;

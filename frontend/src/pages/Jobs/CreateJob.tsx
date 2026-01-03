import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import Message from '../../components/Message';

const CreateJob: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [showMessage, setShowMessage] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: '',
    city: '',
    district: '',
    salaryMin: '',
    salaryMax: '',
    currency: 'NPR',
    requirements: '',
    deadline: '',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!user?.roles.includes('farmer') && !user?.roles.includes('organization')) {
      setError('Only farmers and organizations can create jobs');
      return;
    }

    try {
      const jobData: any = {
        title: formData.title,
        description: formData.description,
        category: formData.category,
        location: {},
        salary: {},
        requirements: [],
      };

      if (formData.city) jobData.location.city = formData.city;
      if (formData.district) jobData.location.district = formData.district;
      if (formData.salaryMin || formData.salaryMax) {
        jobData.salary = {
          min: formData.salaryMin ? parseInt(formData.salaryMin) : undefined,
          max: formData.salaryMax ? parseInt(formData.salaryMax) : undefined,
          currency: formData.currency,
        };
      }
      if (formData.requirements) {
        jobData.requirements = formData.requirements.split('\n').filter(r => r.trim());
      }
      if (formData.deadline) {
        jobData.deadline = new Date(formData.deadline).toISOString();
      }

      const response = await api.post('/jobs', jobData);
      if (response.data.success) {
        setMessage('Job created successfully!');
        setShowMessage(true);
        setTimeout(() => {
          navigate('/jobs');
        }, 2000);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create job');
    }
  };

  if (!user?.roles.includes('farmer') && !user?.roles.includes('organization')) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded p-4 text-center">
          <h2 className="text-red-800 mb-2 text-xl font-bold">Access Denied</h2>
          <p className="text-red-600">Only farmers and organizations can create jobs. Apply for these roles in your profile.</p>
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
            navigate('/jobs');
          }}
        />
      )}
      <div className="mb-8">
        <h1 className="text-[#2d5016] mb-2 text-3xl font-bold">Create Job Post</h1>
        <p className="text-gray-600">Post a job opportunity for your farm or organization</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-lg shadow-md">
        <div className="mb-6">
          <label className="block mb-2 text-gray-700 font-medium">Job Title *</label>
          <input
            type="text"
            name="title"
            value={formData.title}
            onChange={handleChange}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
            placeholder="e.g., Farm Manager"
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
            placeholder="Describe the job responsibilities and requirements..."
          />
        </div>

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
            <option value="farm-worker">Farm Worker</option>
            <option value="manager">Manager</option>
            <option value="technician">Technician</option>
            <option value="other">Other</option>
          </select>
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
          <label className="block mb-2 text-gray-700 font-medium">Salary Range</label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <input
                type="number"
                name="salaryMin"
                value={formData.salaryMin}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                placeholder="Min"
              />
            </div>
            <div>
              <input
                type="number"
                name="salaryMax"
                value={formData.salaryMax}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                placeholder="Max"
              />
            </div>
            <div>
              <select
                name="currency"
                value={formData.currency}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
              >
                <option value="NPR">NPR</option>
                <option value="USD">USD</option>
              </select>
            </div>
          </div>
        </div>

        <div className="mb-6">
          <label className="block mb-2 text-gray-700 font-medium">Requirements (one per line)</label>
          <textarea
            name="requirements"
            value={formData.requirements}
            onChange={handleChange}
            rows={4}
            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
            placeholder="e.g., 5+ years experience&#10;Degree in Agriculture&#10;Valid driver's license"
          />
        </div>

        <div className="mb-6">
          <label className="block mb-2 text-gray-700 font-medium">Application Deadline</label>
          <input
            type="date"
            name="deadline"
            value={formData.deadline}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
          />
        </div>

        {error && <div className="text-red-500 mb-4 p-3 bg-red-50 rounded">{error}</div>}

        <div className="flex gap-4">
          <button type="submit" className="bg-[#2d5016] text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-[#4a7c2a]">
            Create Job Post
          </button>
          <button
            type="button"
            onClick={() => navigate('/jobs')}
            className="bg-gray-500 text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-gray-600"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateJob;











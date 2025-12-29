import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { User } from '../../types';
import Message from '../../components/Message';

const ConsultationRequest: React.FC = () => {
  const { expertId } = useParams<{ expertId: string }>();
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [expert, setExpert] = useState<User | null>(null);
  const [formData, setFormData] = useState({
    subject: '',
    description: '',
    scheduledAt: '',
  });
  const [showMessage, setShowMessage] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !user?.roles.includes('farmer')) {
      navigate('/consultant');
      return;
    }

    fetchExpert();
  }, [expertId, isAuthenticated, user]);

  const fetchExpert = async () => {
    try {
      const response = await api.get('/consultations/experts');
      if (response.data.success) {
        const expertData = response.data.data.find((e: User) => e._id === expertId);
        if (expertData) {
          setExpert(expertData);
        } else {
          navigate('/consultant');
        }
      }
    } catch (error) {
      console.error('Error fetching expert:', error);
      navigate('/consultant');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      const response = await api.post('/consultations', {
        expertId,
        ...formData,
      });

      if (response.data.success) {
        setMessage('Consultation request submitted successfully!');
        setShowMessage(true);
        setTimeout(() => {
          navigate('/consultant');
        }, 2000);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to submit consultation request');
    }
  };

  if (!expert) {
    return <div className="text-center py-16 text-gray-600">Loading...</div>;
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      {showMessage && (
        <Message
          message={message}
          type="success"
          onClose={() => {
            setShowMessage(false);
            navigate('/consultant');
          }}
        />
      )}
      <div>
        <h1 className="text-[#2d5016] mb-8 text-3xl font-bold">Request Consultation</h1>
        <div className="bg-white p-6 rounded-lg shadow-md mb-8">
          <h2 className="text-[#2d5016] mb-2 text-xl font-semibold">Expert: {expert.name}</h2>
          {expert.organizationName && <p className="text-gray-600 mb-1">Organization: {expert.organizationName}</p>}
          {expert.expertise && expert.expertise.length > 0 && (
            <p className="text-gray-600">Expertise: {expert.expertise.join(', ')}</p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="bg-white p-8 rounded-lg shadow-md">
          <div className="mb-6">
            <label className="block mb-2 text-gray-700 font-medium">Subject</label>
            <input
              type="text"
              value={formData.subject}
              onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              required
              placeholder="e.g., Crop disease management"
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
            />
          </div>

          <div className="mb-6">
            <label className="block mb-2 text-gray-700 font-medium">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              required
              rows={6}
              placeholder="Describe your consultation needs..."
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016] font-sans"
            />
          </div>

          <div className="mb-6">
            <label className="block mb-2 text-gray-700 font-medium">Preferred Date & Time (Optional)</label>
            <input
              type="datetime-local"
              value={formData.scheduledAt}
              onChange={(e) => setFormData({ ...formData, scheduledAt: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
            />
          </div>

          {error && <div className="text-red-500 mb-4 p-3 bg-red-50 rounded">{error}</div>}

          <div className="flex gap-4">
            <button type="submit" className="bg-[#2d5016] text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-[#4a7c2a]">Submit Request</button>
            <button
              type="button"
              onClick={() => navigate('/consultant')}
              className="bg-gray-500 text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-gray-600"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ConsultationRequest;


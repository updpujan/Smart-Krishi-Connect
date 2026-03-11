import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import Message from '../Message';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  referenceType?: 'job' | 'product' | 'comment' | 'chat' | 'post' | 'user' | 'other';
  referenceId?: string;
  reportedUser?: string;
}

const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  onClose,
  referenceType,
  referenceId,
  reportedUser,
}) => {
  const { isAuthenticated } = useAuth();
  const [showMessage, setShowMessage] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    reportType: 'content' as 'user' | 'system' | 'content',
    issueType: '',
    description: '',
  });
  const [screenshots, setScreenshots] = useState<File[]>([]);

  if (!isOpen) return null;

  if (!isAuthenticated) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-8 max-w-md w-full mx-4">
          <h2 className="text-2xl font-bold text-[#2d5016] mb-4">Login Required</h2>
          <p className="text-gray-600 mb-4">Please login to submit a report.</p>
          <button
            onClick={onClose}
            className="w-full bg-[#2d5016] text-white px-4 py-2 rounded hover:bg-[#4a7c2a]"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const userIssueTypes = [
    'Inappropriate Behavior',
    'Harassment',
    'Spam',
    'Fake Profile',
    'Vulgar Language',
    'Threatening Content',
    'Other',
  ];

  const systemIssueTypes = [
    'Page Not Loading',
    'Feature Not Working',
    'Payment Issue',
    'Upload Error',
    'Login Problem',
    'Data Not Saving',
    'Other',
  ];

  const contentIssueTypes = [
    'Inappropriate Content',
    'Spam',
    'Misleading Information',
    'Copyright Violation',
    'Vulgar Language',
    'Hate Speech',
    'Other',
  ];

  const getIssueTypes = () => {
    switch (formData.reportType) {
      case 'user':
        return userIssueTypes;
      case 'system':
        return systemIssueTypes;
      case 'content':
        return contentIssueTypes;
      default:
        return [];
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    if (e.target.name === 'reportType') {
      setFormData(prev => ({ ...prev, issueType: '' }));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      if (filesArray.length > 5) {
        setError('Maximum 5 attachments allowed');
        return;
      }
      setScreenshots(filesArray);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (!formData.issueType || !formData.description.trim()) {
      setError('Please fill in all required fields');
      setLoading(false);
      return;
    }

    try {
      const submitData = new FormData();
      submitData.append('reportType', formData.reportType);
      submitData.append('issueType', formData.issueType);
      submitData.append('description', formData.description);
      
      if (referenceType) submitData.append('referenceType', referenceType);
      if (referenceId) submitData.append('referenceId', referenceId);
      if (reportedUser) submitData.append('reportedUser', reportedUser);

      screenshots.forEach((file) => {
        submitData.append('screenshots', file);
      });

      const response = await api.post('/reports', submitData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data.success) {
        setMessage('Report submitted successfully! Report ID: ' + response.data.data.reportId);
        setShowMessage(true);
        setFormData({
          reportType: 'content',
          issueType: '',
          description: '',
        });
        setScreenshots([]);
        setTimeout(() => {
          onClose();
          setShowMessage(false);
        }, 2000);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to submit report');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {showMessage && (
          <Message
            message={message}
            type="success"
            onClose={() => setShowMessage(false)}
          />
        )}

        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-[#2d5016]">Submit Report</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-2xl"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-6">
            <label className="block mb-2 text-gray-700 font-medium">Report Type *</label>
            <select
              name="reportType"
              value={formData.reportType}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
            >
              <option value="content">Content Report</option>
              <option value="user">User Report</option>
              <option value="system">System Issue</option>
            </select>
          </div>

          <div className="mb-6">
            <label className="block mb-2 text-gray-700 font-medium">Issue Type *</label>
            <select
              name="issueType"
              value={formData.issueType}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
            >
              <option value="">Select issue type</option>
              {getIssueTypes().map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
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
              placeholder="Please provide a detailed description of the issue..."
            />
          </div>

          <div className="mb-6">
            <label className="block mb-2 text-gray-700 font-medium">Attachments: Photos or Documents (Max 5)</label>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.pdf,.doc,.docx,image/*,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              multiple
              onChange={handleFileChange}
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
            />
            {screenshots.length > 0 && (
              <p className="text-sm text-gray-600 mt-2">{screenshots.length} file(s) selected</p>
            )}
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-600">
              {error}
            </div>
          )}

          <div className="flex gap-4">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-[#2d5016] text-white px-6 py-3 rounded hover:bg-[#4a7c2a] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Submitting...' : 'Submit Report'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-gray-500 text-white px-6 py-3 rounded hover:bg-gray-600"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ReportModal;

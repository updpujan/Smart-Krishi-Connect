import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import { User, RoleApplication } from '../../types';
import Message from '../../components/Message';

const Profile: React.FC = () => {
  const { user: authUser, isAuthenticated } = useAuth();
  const [user, setUser] = useState<User | null>(null);
  const [applications, setApplications] = useState<RoleApplication[]>([]);
  const [showRoleForm, setShowRoleForm] = useState(false);
  const [showMessage, setShowMessage] = useState(false);
  const [message, setMessage] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
  });
  const [roleFormData, setRoleFormData] = useState({
    role: '' as 'farmer' | 'organization' | 'expert' | '',
    additionalInfo: {} as any,
  });
  const [documents, setDocuments] = useState<File[]>([]);

  useEffect(() => {
    if (isAuthenticated && authUser) {
      fetchUserData();
      fetchApplications();
    }
  }, [isAuthenticated, authUser]);

  const fetchUserData = async () => {
    try {
      const response = await api.get('/auth/me');
      if (response.data.success) {
        const userData = response.data.data;
        setUser(userData);
        setFormData({
          name: userData.name || '',
          email: userData.email || '',
          phone: userData.phone || '',
          address: userData.address || '',
        });
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
    }
  };

  const fetchApplications = async () => {
    try {
      const response = await api.get('/role-applications/my-applications');
      if (response.data.success) {
        setApplications(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching applications:', error);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await api.put('/auth/profile', formData);
      if (response.data.success) {
        setUser(response.data.data);
        setMessage('Profile updated successfully!');
        setShowMessage(true);
      }
    } catch (error: any) {
      setMessage(error.response?.data?.message || 'Failed to update profile');
      setShowMessage(true);
    }
  };

  const handleRoleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const role = e.target.value as 'farmer' | 'organization' | 'expert';
    setRoleFormData({
      ...roleFormData,
      role,
      additionalInfo: {},
    });
  };

  const handleAdditionalInfoChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setRoleFormData({
      ...roleFormData,
      additionalInfo: {
        ...roleFormData.additionalInfo,
        [e.target.name]: e.target.value,
      },
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setDocuments(Array.from(e.target.files));
    }
  };

  const handleRoleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const formDataToSend = new FormData();
      formDataToSend.append('role', roleFormData.role);
      formDataToSend.append('additionalInfo', JSON.stringify(roleFormData.additionalInfo));
      documents.forEach((file) => {
        formDataToSend.append('documents', file);
      });

      const response = await api.post('/role-applications', formDataToSend, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data.success) {
        setMessage('Role application submitted successfully!');
        setShowMessage(true);
        setShowRoleForm(false);
        setRoleFormData({ role: '', additionalInfo: {} });
        setDocuments([]);
        fetchApplications();
        fetchUserData();
      }
    } catch (error: any) {
      setMessage(error.response?.data?.message || 'Failed to submit application');
      setShowMessage(true);
    }
  };

  if (!isAuthenticated) {
    return <div className="text-center py-16 text-gray-600">Please login to view your profile</div>;
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      {showMessage && (
        <Message
          message={message}
          type="success"
          onClose={() => setShowMessage(false)}
        />
      )}
      <div>
        <h1 className="text-[#2d5016] mb-8 text-3xl font-bold">Profile</h1>

        <div className="bg-white p-8 rounded-lg shadow-md mb-8">
          <h2 className="text-[#2d5016] mb-6 text-xl font-semibold">Personal Information</h2>
          <form onSubmit={handleUpdate} className="flex flex-col gap-4">
            <div className="flex flex-col">
              <label className="mb-2 text-gray-700 font-medium">Name</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
              />
            </div>
            <div className="flex flex-col">
              <label className="mb-2 text-gray-700 font-medium">Email</label>
              <input
                type="email"
                value={formData.email}
                disabled
                className="px-3 py-2 border border-gray-300 rounded bg-gray-100 cursor-not-allowed"
              />
            </div>
            <div className="flex flex-col">
              <label className="mb-2 text-gray-700 font-medium">Phone</label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
              />
            </div>
            <div className="flex flex-col">
              <label className="mb-2 text-gray-700 font-medium">Address</label>
              <input
                type="text"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
              />
            </div>
            <button type="submit" className="bg-[#2d5016] text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-[#4a7c2a]">Update Profile</button>
          </form>
        </div>

        <div className="bg-white p-8 rounded-lg shadow-md mb-8">
          <h2 className="text-[#2d5016] mb-4 text-xl font-semibold">Current Roles</h2>
          <p className="text-gray-600 mb-4 text-sm">{/**You can have multiple roles. Each role gives you access to different features.**/}</p>
          <div className="flex flex-wrap gap-2">
            {user?.roles && user.roles.length > 0 ? (
              user.roles.map((role) => (
                <span key={role} className="bg-green-100 text-green-800 px-4 py-2 rounded font-medium capitalize">{role}</span>
              ))
            ) : (
              <p className="text-gray-500">{/**No roles assigned yet. Apply for a role below to get started.**/}</p>
            )}
          </div>
        </div>

        <div className="bg-white p-8 rounded-lg shadow-md mb-8">
          <h2 className="text-[#2d5016] mb-4 text-xl font-semibold">Apply for Additional Roles</h2>
          <p className="text-gray-600 mb-4 text-sm">{/**You can apply for multiple roles. After one role is approved, you can apply for another.**/}</p>
          
          {(() => {
            const availableRoles = ['farmer', 'organization', 'expert'].filter(
              role => !user?.roles.includes(role)
            );
            
            if (availableRoles.length === 0) {
              return (
                <div className="bg-blue-50 border border-blue-200 rounded p-4">
                  <p className="text-blue-800">{/**You have applied for all available roles!**/}</p>
                </div>
              );
            }
            
            return (
              <>
                {!showRoleForm ? (
                  <div>
                    <button onClick={() => setShowRoleForm(true)} className="bg-[#2d5016] text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-[#4a7c2a]">
                      Apply for {availableRoles.length > 1 ? 'a Role' : `${availableRoles[0]} Role`}
                    </button>
                    <p className="text-gray-500 text-sm mt-2">
                      Available roles: {availableRoles.map(r => r.charAt(0).toUpperCase() + r.slice(1)).join(', ')}
                    </p>
                  </div>
                ) : (
            <form onSubmit={handleRoleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col">
                <label className="mb-2 text-gray-700 font-medium">Select Role</label>
                <select
                  value={roleFormData.role}
                  onChange={handleRoleChange}
                  required
                  className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                >
                  <option value="">Select a role to apply for</option>
                  {!user?.roles.includes('farmer') && (
                    <option value="farmer">Farmer - Manage farms, create products, post jobs, request consultations</option>
                  )}
                  {!user?.roles.includes('organization') && (
                    <option value="organization">Organization - Create products, post jobs</option>
                  )}
                  {!user?.roles.includes('expert') && (
                    <option value="expert">Expert - Provide consultations to farmers</option>
                  )}
                </select>
              </div>

              {roleFormData.role === 'farmer' && (
                <>
                  <div className="flex flex-col">
                    <label className="mb-2 text-gray-700 font-medium">Farm Size</label>
                    <input
                      type="text"
                      name="farmSize"
                      onChange={handleAdditionalInfoChange}
                      placeholder="e.g., 5 acres"
                      className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                    />
                  </div>
                  <div className="flex flex-col">
                    <label className="mb-2 text-gray-700 font-medium">Years of Experience</label>
                    <input
                      type="number"
                      name="yearsOfExperience"
                      onChange={handleAdditionalInfoChange}
                      placeholder="e.g., 10"
                      className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                    />
                  </div>
                </>
              )}

              {roleFormData.role === 'organization' && (
                <div className="flex flex-col">
                  <label className="mb-2 text-gray-700 font-medium">Organization Name</label>
                  <input
                    type="text"
                    name="organizationName"
                    onChange={handleAdditionalInfoChange}
                    required
                    className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                  />
                </div>
              )}

              {roleFormData.role === 'expert' && (
                <div className="flex flex-col">
                  <label className="mb-2 text-gray-700 font-medium">Expertise Areas (comma separated)</label>
                  <input
                    type="text"
                    name="expertise"
                    onChange={handleAdditionalInfoChange}
                    placeholder="e.g., Crop Management, Soil Science"
                    className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                  />
                </div>
              )}

              <div className="flex flex-col">
                <label className="mb-2 text-gray-700 font-medium">Documents (PDF, DOC, DOCX, Images)</label>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                  onChange={handleFileChange}
                  className="px-3 py-2 border border-gray-300 rounded"
                />
              </div>

              <div className="flex gap-4">
                <button type="submit" className="bg-[#2d5016] text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-[#4a7c2a]">Submit Application</button>
                <button
                  type="button"
                  onClick={() => {
                    setShowRoleForm(false);
                    setRoleFormData({ role: '', additionalInfo: {} });
                    setDocuments([]);
                  }}
                  className="bg-gray-500 text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-gray-600"
                >
                  Cancel
                </button>
              </div>
            </form>
                )}
              </>
            );
          })()}
        </div>

        <div className="bg-white p-8 rounded-lg shadow-md">
          <h2 className="text-[#2d5016] mb-6 text-xl font-semibold">Role Applications</h2>
          {applications.length === 0 ? (
            <p>No applications submitted</p>
          ) : (
            <div className="flex flex-col gap-4">
              {applications.map((app) => (
                <div key={app._id} className="p-4 border border-gray-300 rounded bg-gray-50">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium text-[#2d5016]">{app.role}</span>
                    <span className={`px-3 py-1 rounded text-xs font-medium ${
                      app.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                      app.status === 'approved' ? 'bg-green-100 text-green-800' :
                      'bg-red-100 text-red-800'
                    }`}>{app.status}</span>
                  </div>
                  {app.rejectionReason && (
                    <p className="text-red-800 text-sm mt-2">Reason: {app.rejectionReason}</p>
                  )}
                  <p className="text-gray-600 text-sm mt-2">
                    Applied: {app.createdAt ? new Date(app.createdAt).toLocaleDateString() : 'N/A'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Profile;


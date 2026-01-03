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
  const [documentTypes, setDocumentTypes] = useState<string[]>([]);

  // Available document types based on role
  const getDocumentTypeOptions = (role: string) => {
    const commonTypes = [
      { value: 'idproof', label: 'ID Proof (Citizenship/License)' },
      { value: 'other', label: 'Other (Specify below)' },
    ];

    if (role === 'farmer') {
      return [
        { value: 'landproof', label: 'Land Ownership Proof' },
        { value: 'registration', label: 'Farm Registration' },
        ...commonTypes,
      ];
    } else if (role === 'organization') {
      return [
        { value: 'businesslicense', label: 'Business License' },
        { value: 'registration', label: 'Company Registration' },
        { value: 'taxdocument', label: 'Tax Document' },
        ...commonTypes,
      ];
    } else if (role === 'expert') {
      return [
        { value: 'certificate', label: 'Professional Certificate' },
        { value: 'qualification', label: 'Educational Qualification' },
        { value: 'experience', label: 'Experience Letter' },
        ...commonTypes,
      ];
    }
    return commonTypes;
  };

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
      const newFiles = Array.from(e.target.files);
      setDocuments(prev => [...prev, ...newFiles]);
      // Default document type for new files
      setDocumentTypes(prev => [...prev, ...newFiles.map(() => 'idproof')]);
    }
  };

  const handleDocumentTypeChange = (index: number, type: string) => {
    setDocumentTypes(prev => {
      const updated = [...prev];
      updated[index] = type;
      return updated;
    });
  };

  const removeDocument = (index: number) => {
    setDocuments(prev => prev.filter((_, i) => i !== index));
    setDocumentTypes(prev => prev.filter((_, i) => i !== index));
  };

  const handleRoleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const formDataToSend = new FormData();
      formDataToSend.append('role', roleFormData.role);
      formDataToSend.append('additionalInfo', JSON.stringify(roleFormData.additionalInfo));
      formDataToSend.append('documentTypes', JSON.stringify(documentTypes));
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
        setDocumentTypes([]);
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
            const availableRoles: ('farmer' | 'organization' | 'expert')[] = (['farmer', 'organization', 'expert'] as const).filter(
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
                      <label className="mb-2 text-gray-700 font-medium">Supporting Documents</label>
                      <p className="text-sm text-gray-500 mb-3">Upload documents to verify your role application (PDF, DOC, DOCX, Images)</p>

                      {/* Drag & Drop Area */}
                      <div
                        className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-[#2d5016] transition-colors cursor-pointer bg-gray-50"
                        onClick={() => document.getElementById('doc-upload')?.click()}
                      >
                        <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                        </svg>
                        <p className="mt-2 text-sm text-gray-600">Click to upload or drag and drop</p>
                        <p className="text-xs text-gray-400">PDF, DOC, DOCX, JPG, PNG up to 10MB each</p>
                        <input
                          id="doc-upload"
                          type="file"
                          multiple
                          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                          onChange={handleFileChange}
                          className="hidden"
                        />
                      </div>

                      {/* Uploaded Files List */}
                      {documents.length > 0 && (
                        <div className="mt-4 space-y-3">
                          {documents.map((file, index) => (
                            <div key={index} className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-lg">
                              {/* File Icon */}
                              <div className="flex-shrink-0 w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                                <svg className="w-5 h-5 text-[#2d5016]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                </svg>
                              </div>

                              {/* File Name */}
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-gray-700 truncate">{file.name}</p>
                                <p className="text-xs text-gray-400">{(file.size / 1024).toFixed(1)} KB</p>
                              </div>

                              {/* Document Type Selection */}
                              <div className="flex flex-col gap-2">
                                <select
                                  value={(() => {
                                    const currentType = documentTypes[index];
                                    const options = getDocumentTypeOptions(roleFormData.role);
                                    // If current type is in options, use it. Otherwise, if it's not empty, it's a custom type (so use 'other').
                                    // If it's empty, use 'other' (to show input).
                                    const isPredefined = options.some(opt => opt.value === currentType);
                                    return isPredefined ? currentType : 'other';
                                  })()}
                                  onChange={(e) => {
                                    const value = e.target.value;
                                    if (value === 'other') {
                                      // If user selects 'other', clear the type so they can type it
                                      handleDocumentTypeChange(index, '');
                                    } else {
                                      handleDocumentTypeChange(index, value);
                                    }
                                  }}
                                  className="px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                                >
                                  {getDocumentTypeOptions(roleFormData.role).map(opt => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                  ))}
                                </select>

                                {/* Custom Document Type Input */}
                                {(() => {
                                  const currentType = documentTypes[index];
                                  const options = getDocumentTypeOptions(roleFormData.role);
                                  const isPredefined = options.some(opt => opt.value === currentType);

                                  if (!isPredefined || currentType === 'other') {
                                    return (
                                      <input
                                        type="text"
                                        placeholder="Specify document type"
                                        value={currentType === 'other' ? '' : currentType}
                                        onChange={(e) => handleDocumentTypeChange(index, e.target.value)}
                                        className="px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                                        autoFocus
                                      />
                                    );
                                  }
                                  return null;
                                })()}
                              </div>

                              {/* Remove Button */}
                              <button
                                type="button"
                                onClick={() => removeDocument(index)}
                                className="flex-shrink-0 p-1 text-red-500 hover:bg-red-50 rounded transition-colors border-none bg-transparent cursor-pointer"
                              >
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex gap-4">
                      <button type="submit" className="bg-[#2d5016] text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-[#4a7c2a]">Submit Application</button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowRoleForm(false);
                          setRoleFormData({ role: '', additionalInfo: {} });
                          setDocuments([]);
                          setDocumentTypes([]);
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
                    <span className={`px-3 py-1 rounded text-xs font-medium ${app.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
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


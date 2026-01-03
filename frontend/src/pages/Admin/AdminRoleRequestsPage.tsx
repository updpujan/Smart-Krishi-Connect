import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { RoleApplication } from '../../types';

const AdminRoleRequestsPage: React.FC = () => {
  const navigate = useNavigate();
  const [applications, setApplications] = useState<RoleApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    try {
      const response = await api.get('/role-applications');
      if (response.data.success) {
        setApplications(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching applications:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleViewDocument = (documentPath: string) => {
    navigate(`/admin/document/${encodeURIComponent(documentPath)}`);
  };

  const formatAdditionalInfo = (additionalInfo: any): { label: string; value: string | number }[] => {
    if (!additionalInfo) {
      return [];
    }

    let parsedInfo = additionalInfo;
    if (typeof additionalInfo === 'string') {
      try {
        parsedInfo = JSON.parse(additionalInfo);
      } catch (e) {
        return [{ label: 'Additional Info', value: additionalInfo }];
      }
    }

    if (typeof parsedInfo !== 'object' || parsedInfo === null) {
      return [];
    }

    const formatted: { label: string; value: string | number }[] = [];
    const fieldLabels: { [key: string]: string } = {
      organizationName: 'Organization Name',
      farmSize: 'Farm Size',
      yearsOfExperience: 'Years of Experience',
      expertise: 'Expertise Areas',
    };

    Object.keys(parsedInfo).forEach((key) => {
      const value = parsedInfo[key];
      if (value !== null && value !== undefined) {
        const label = fieldLabels[key] || key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1').trim();
        
        let displayValue: string | number;
        if (Array.isArray(value)) {
          displayValue = value.length > 0 ? value.join(', ') : '(empty)';
        } else if (typeof value === 'string') {
          if (value.trim().startsWith('{') || value.trim().startsWith('[')) {
            try {
              const parsed = JSON.parse(value);
              if (Array.isArray(parsed)) {
                displayValue = parsed.join(', ');
              } else if (typeof parsed === 'object') {
                displayValue = Object.entries(parsed).map(([k, v]) => `${k}: ${v}`).join(', ');
              } else {
                displayValue = value;
              }
            } catch (e) {
              displayValue = value;
            }
          } else if (value.includes(',')) {
            const trimmed = value.split(',').map(s => s.trim()).filter(s => s);
            displayValue = trimmed.length > 0 ? trimmed.join(', ') : value || '(empty)';
          } else {
            displayValue = value || '(empty)';
          }
        } else if (typeof value === 'object' && value !== null) {
          displayValue = Object.entries(value).map(([k, v]) => {
            const val = Array.isArray(v) ? v.join(', ') : String(v);
            return `${k}: ${val}`;
          }).join('; ');
        } else {
          displayValue = value;
        }
        
        formatted.push({ label, value: displayValue });
      }
    });

    return formatted;
  };

  const handleReviewApplication = async (id: string, status: 'approved' | 'rejected', reason?: string) => {
    try {
      const response = await api.put(`/role-applications/${id}`, { status, rejectionReason: reason });
      if (response.data.success) {
        fetchApplications();
      }
    } catch (error) {
      console.error('Error reviewing application:', error);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full">Loading...</div>;
  }

  const filteredApps = activeTab === 'all' 
    ? applications 
    : applications.filter(app => app.status === activeTab);

  return (
    <div className="p-8 min-h-full">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Role Applications</h1>
        <p className="text-gray-600">Review and manage role application requests</p>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-md p-4 mb-6">
        <div className="flex gap-2 border-b border-gray-200">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeTab === 'all'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
            }`}
          >
            All ({applications.length})
          </button>
          <button
            onClick={() => setActiveTab('pending')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeTab === 'pending'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
            }`}
          >
            Pending ({applications.filter(app => app.status === 'pending').length})
          </button>
          <button
            onClick={() => setActiveTab('approved')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeTab === 'approved'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
            }`}
          >
            Approved ({applications.filter(app => app.status === 'approved').length})
          </button>
          <button
            onClick={() => setActiveTab('rejected')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeTab === 'rejected'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
            }`}
          >
            Rejected ({applications.filter(app => app.status === 'rejected').length})
          </button>
        </div>
      </div>

      {/* Applications List */}
      {filteredApps.length === 0 ? (
        <div className="bg-white rounded-lg shadow-md p-8 text-center">
          <p className="text-gray-600">No {activeTab === 'all' ? '' : activeTab} applications found</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredApps.map((app) => (
            <div key={app._id} className="bg-white rounded-lg shadow-md p-6">
              <div className="flex justify-between items-start gap-8 flex-col md:flex-row">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h4 className="text-[#2d5016] text-lg font-semibold">{app.user.name}</h4>
                    <span className={`px-3 py-1 rounded text-xs font-medium ${
                      app.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                      app.status === 'approved' ? 'bg-green-100 text-green-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {app.status.charAt(0).toUpperCase() + app.status.slice(1)}
                    </span>
                  </div>
                  <p className="text-gray-600 mb-1">Email: {app.user.email}</p>
                  {app.user.phone && <p className="text-gray-600 mb-1">Phone: {app.user.phone}</p>}
                  <p className="text-gray-600 mb-1">Role: <strong className="capitalize">{app.role}</strong></p>
                  <p className="text-gray-600 mb-1">Applied: {app.createdAt ? new Date(app.createdAt).toLocaleString() : 'N/A'}</p>
                  
                  {app.status !== 'pending' && (
                    <div className="mt-3 p-3 bg-gray-50 rounded">
                      <p className="text-sm text-gray-600">
                        <strong>Reviewed by:</strong> {typeof app.reviewedBy === 'object' && app.reviewedBy ? app.reviewedBy.name : 'N/A'}
                      </p>
                      {app.reviewedAt && (
                        <p className="text-sm text-gray-600">
                          <strong>Reviewed on:</strong> {new Date(app.reviewedAt).toLocaleString()}
                        </p>
                      )}
                      {app.status === 'rejected' && app.rejectionReason && (
                        <p className="text-sm text-red-600 mt-2">
                          <strong>Rejection Reason:</strong> {app.rejectionReason}
                        </p>
                      )}
                    </div>
                  )}

                  {app.additionalInfo && Object.keys(app.additionalInfo).length > 0 && (() => {
                    const formattedInfo = formatAdditionalInfo(app.additionalInfo);
                    return (
                      <div className="mt-4 p-4 bg-gray-50 rounded">
                        <strong className="block mb-2">Additional Info:</strong>
                        {formattedInfo.length > 0 ? (
                          <div className="mt-2 space-y-2">
                            {formattedInfo.map((item, index) => (
                              <div key={index} className="text-sm">
                                <span className="font-medium text-gray-700">{item.label}:</span>{' '}
                                <span className="text-gray-600">{String(item.value)}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="mt-2 space-y-2">
                            {Object.entries(app.additionalInfo).map(([key, value]) => {
                              if (value === null || value === undefined) return null;
                              const label = key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1').trim();
                              let displayValue: string;
                              if (Array.isArray(value)) {
                                displayValue = value.join(', ');
                              } else if (typeof value === 'object' && value !== null) {
                                displayValue = Object.entries(value).map(([k, v]) => {
                                  const val = Array.isArray(v) ? v.join(', ') : String(v);
                                  return `${k}: ${val}`;
                                }).join('; ');
                              } else {
                                displayValue = String(value);
                              }
                              return (
                                <div key={key} className="text-sm">
                                  <span className="font-medium text-gray-700">{label}:</span>{' '}
                                  <span className="text-gray-600">{displayValue}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {app.documents && app.documents.length > 0 && (
                    <div className="mt-4">
                      <strong className="block mb-2">Documents:</strong>
                      <div className="flex flex-wrap gap-2">
                        {app.documents.map((doc, index) => (
                          <button
                            key={index}
                            onClick={() => handleViewDocument(doc)}
                            className="text-[#2d5016] no-underline px-3 py-1 bg-green-100 rounded text-sm hover:bg-green-200 border-none cursor-pointer transition-colors"
                          >
                            View Document {index + 1}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                
                {app.status === 'pending' && (
                  <div className="flex flex-col gap-2 md:flex-row">
                    <button
                      onClick={() => handleReviewApplication(app._id, 'approved')}
                      className="bg-green-500 text-white px-4 py-2 rounded border-none cursor-pointer font-medium transition-colors hover:bg-green-600"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => {
                        const reason = prompt('Enter rejection reason:');
                        if (reason) {
                          handleReviewApplication(app._id, 'rejected', reason);
                        }
                      }}
                      className="bg-red-500 text-white px-4 py-2 rounded border-none cursor-pointer font-medium transition-colors hover:bg-red-600"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminRoleRequestsPage;


import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import { RoleApplication, Report } from '../../types';

const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<any>(null);
  const [applications, setApplications] = useState<RoleApplication[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [activeReportTab, setActiveReportTab] = useState<'all' | 'pending' | 'on_work' | 'solved' | 'rejected'>('all');
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchDashboardData();
    }
  }, [user]);

  const fetchDashboardData = async () => {
    try {
      const [statsResponse, appsResponse, reportsResponse] = await Promise.all([
        api.get('/admin/dashboard'),
        api.get('/role-applications'),
        api.get('/reports'),
      ]);

      if (statsResponse.data.success) {
        setStats(statsResponse.data.data);
      }

      if (appsResponse.data.success) {
        setApplications(appsResponse.data.data);
      }

      if (reportsResponse.data.success) {
        setReports(reportsResponse.data.data);
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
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

    // If additionalInfo is a string, try to parse it as JSON
    let parsedInfo = additionalInfo;
    if (typeof additionalInfo === 'string') {
      try {
        parsedInfo = JSON.parse(additionalInfo);
      } catch (e) {
        // If parsing fails, treat it as a regular string value
        return [{ label: 'Additional Info', value: additionalInfo }];
      }
    }

    if (typeof parsedInfo !== 'object' || parsedInfo === null) {
      return [];
    }

    const formatted: { label: string; value: string | number }[] = [];
    
    // Field label mappings
    const fieldLabels: { [key: string]: string } = {
      organizationName: 'Organization Name',
      farmSize: 'Farm Size',
      yearsOfExperience: 'Years of Experience',
      expertise: 'Expertise Areas',
    };

    Object.keys(parsedInfo).forEach((key) => {
      const value = parsedInfo[key];
      // Only skip if value is null or undefined (allow empty strings, 0, false, etc.)
      if (value !== null && value !== undefined) {
        const label = fieldLabels[key] || key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1').trim();
        
        let displayValue: string | number;
        
        // Handle arrays (like expertise)
        if (Array.isArray(value)) {
          displayValue = value.length > 0 ? value.join(', ') : '(empty)';
        } else if (typeof value === 'string') {
          // Try to parse if it looks like JSON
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
            // Handle comma-separated strings (expertise might be stored as string)
            const trimmed = value.split(',').map(s => s.trim()).filter(s => s);
            displayValue = trimmed.length > 0 ? trimmed.join(', ') : value || '(empty)';
          } else {
            displayValue = value || '(empty)';
          }
        } else if (typeof value === 'object' && value !== null) {
          // Handle nested objects - show key-value pairs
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
        fetchDashboardData();
      }
    } catch (error) {
      console.error('Error reviewing application:', error);
    }
  };

  const handleUpdateReport = async (id: string, status: 'pending' | 'on_work' | 'solved' | 'rejected') => {
    try {
      const response = await api.put(`/reports/${id}`, { status, adminNotes });
      if (response.data.success) {
        fetchDashboardData();
        setShowReportModal(false);
        setSelectedReport(null);
        setAdminNotes('');
      }
    } catch (error) {
      console.error('Error updating report:', error);
    }
  };

  const handleViewReport = (report: Report) => {
    setSelectedReport(report);
    setAdminNotes(report.adminNotes || '');
    setShowReportModal(true);
  };

  if (user?.role !== 'admin') {
    return (
      <div className="text-center py-16 text-gray-600">
        <h2 className="text-red-800 mb-4 text-2xl font-bold">Access Denied</h2>
        <p>You need to be an admin to access this page.</p>
      </div>
    );
  }

  if (loading) {
    return <div className="text-center py-16 text-gray-600">Loading...</div>;
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">      
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          <div className="bg-white p-8 rounded-lg shadow-md text-center">
            <h3 className="text-gray-600 text-sm mb-4 uppercase">Total Users</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.users?.total || 0}</p>
          </div>
          <div className="bg-white p-8 rounded-lg shadow-md text-center">
            <h3 className="text-gray-600 text-sm mb-4 uppercase">Farmers</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.users?.farmers || 0}</p>
          </div>
          <div className="bg-white p-8 rounded-lg shadow-md text-center">
            <h3 className="text-gray-600 text-sm mb-4 uppercase">Organizations</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.users?.organizations || 0}</p>
          </div>
          <div className="bg-white p-8 rounded-lg shadow-md text-center">
            <h3 className="text-gray-600 text-sm mb-4 uppercase">Experts</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.users?.experts || 0}</p>
          </div>
          <div className="bg-white p-8 rounded-lg shadow-md text-center">
            <h3 className="text-gray-600 text-sm mb-4 uppercase">Pending Applications (Role)</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.applications?.pending || 0}</p>
          </div>
          <div className="bg-white p-8 rounded-lg shadow-md text-center">
            <h3 className="text-gray-600 text-sm mb-4 uppercase">Pending Reports (Issues)</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.reports?.pending || 0}</p>
          </div>
          <div className="bg-white p-8 rounded-lg shadow-md text-center">
            <h3 className="text-gray-600 text-sm mb-4 uppercase">Total Products</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.marketplace?.products || 0}</p>
          </div>
          <div className="bg-white p-8 rounded-lg shadow-md text-center">
            <h3 className="text-gray-600 text-sm mb-4 uppercase">Total Jobs</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.jobs?.total || 0}</p>
          </div>
        </div>
        
      )}

      <div className="bg-white p-8 rounded-lg shadow-md">
        <h2 className="text-[#2d5016] mb-6 text-2xl font-semibold">Role Applications</h2>
        
        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b border-gray-200">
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

        {/* Filtered Applications */}
        {(() => {
          const filteredApps = activeTab === 'all' 
            ? applications 
            : applications.filter(app => app.status === activeTab);
          
          if (filteredApps.length === 0) {
            return <p className="text-gray-600">No {activeTab === 'all' ? '' : activeTab} applications found</p>;
          }

          return (
            <div className="flex flex-col gap-6">
              {filteredApps.map((app) => (
                <div key={app._id} className="border border-gray-300 rounded-lg p-6">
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
                                    // For objects, show key-value pairs in readable format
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
          );
        })()}
      </div>

      {/* Reports Section */}
      <div className="bg-white p-8 rounded-lg shadow-md mt-8">
        <h2 className="text-[#2d5016] mb-6 text-2xl font-semibold">Reports</h2>
        
        {/* Report Tabs */}
        <div className="flex gap-2 mb-6 border-b border-gray-200">
          <button
            onClick={() => setActiveReportTab('all')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeReportTab === 'all'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
            }`}
          >
            All ({reports.length})
          </button>
          <button
            onClick={() => setActiveReportTab('pending')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeReportTab === 'pending'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
            }`}
          >
            Pending ({reports.filter(r => r.status === 'pending').length})
          </button>
          <button
            onClick={() => setActiveReportTab('on_work')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeReportTab === 'on_work'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
            }`}
          >
            On Work ({reports.filter(r => r.status === 'on_work').length})
          </button>
          <button
            onClick={() => setActiveReportTab('solved')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeReportTab === 'solved'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
            }`}
          >
            Solved ({reports.filter(r => r.status === 'solved').length})
          </button>
          <button
            onClick={() => setActiveReportTab('rejected')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeReportTab === 'rejected'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
            }`}
          >
            Rejected ({reports.filter(r => r.status === 'rejected').length})
          </button>
        </div>

        {/* Filtered Reports */}
        {(() => {
          const filteredReports = activeReportTab === 'all' 
            ? reports 
            : reports.filter(r => r.status === activeReportTab);
          
          if (filteredReports.length === 0) {
            return <p className="text-gray-600">No {activeReportTab === 'all' ? '' : activeReportTab} reports found</p>;
          }

          return (
            <div className="flex flex-col gap-6">
              {filteredReports.map((report) => (
                <div key={report._id} className="border border-gray-300 rounded-lg p-6">
                  <div className="flex justify-between items-start gap-8 flex-col md:flex-row">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h4 className="text-[#2d5016] text-lg font-semibold">Report ID: {report.reportId}</h4>
                        <span className={`px-3 py-1 rounded text-xs font-medium ${
                          report.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                          report.status === 'on_work' ? 'bg-blue-100 text-blue-800' :
                          report.status === 'solved' ? 'bg-green-100 text-green-800' :
                          'bg-red-100 text-red-800'
                        }`}>
                          {report.status.replace('_', ' ').toUpperCase()}
                        </span>
                        <span className={`px-3 py-1 rounded text-xs font-medium ${
                          report.reportType === 'user' ? 'bg-purple-100 text-purple-800' :
                          report.reportType === 'system' ? 'bg-orange-100 text-orange-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {report.reportType.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-gray-600 mb-1"><strong>Reported by:</strong> {report.reportedBy.name} ({report.reportedBy.email})</p>
                      <p className="text-gray-600 mb-1"><strong>Issue Type:</strong> {report.issueType}</p>
                      <p className="text-gray-600 mb-1"><strong>Description:</strong> {report.description}</p>
                      {report.reportedUser && (
                        <p className="text-gray-600 mb-1"><strong>Reported User:</strong> {typeof report.reportedUser === 'object' ? report.reportedUser.name : 'N/A'}</p>
                      )}
                      {report.referenceType && (
                        <p className="text-gray-600 mb-1"><strong>Reference:</strong> {report.referenceType} {report.referenceId ? `(ID: ${report.referenceId})` : ''}</p>
                      )}
                      <p className="text-gray-600 mb-1"><strong>Submitted:</strong> {report.createdAt ? new Date(report.createdAt).toLocaleString() : 'N/A'}</p>
                      
                      {report.screenshots && report.screenshots.length > 0 && (
                        <div className="mt-4">
                          <strong className="block mb-2">Screenshots:</strong>
                          <div className="flex flex-wrap gap-2">
                            {report.screenshots.map((screenshot, index) => (
                              <img
                                key={index}
                                src={`http://localhost:5000/${screenshot}`}
                                alt={`Screenshot ${index + 1}`}
                                className="w-24 h-24 object-cover rounded border border-gray-300 cursor-pointer hover:opacity-80"
                                onClick={() => window.open(`http://localhost:5000/${screenshot}`, '_blank')}
                              />
                            ))}
                          </div>
                        </div>
                      )}

                      {report.adminNotes && (
                        <div className="mt-4 p-3 bg-gray-50 rounded">
                          <strong className="block mb-1">Admin Notes:</strong>
                          <p className="text-sm text-gray-600">{report.adminNotes}</p>
                        </div>
                      )}

                      {report.reviewedBy && (
                        <div className="mt-2 text-sm text-gray-600">
                          <strong>Reviewed by:</strong> {typeof report.reviewedBy === 'object' ? report.reviewedBy.name : 'N/A'}
                          {report.reviewedAt && ` on ${new Date(report.reviewedAt).toLocaleString()}`}
                        </div>
                      )}
                    </div>
                    
                    <div className="flex flex-col gap-2">
                      <button
                        onClick={() => handleViewReport(report)}
                        className="bg-blue-500 text-white px-4 py-2 rounded border-none cursor-pointer font-medium transition-colors hover:bg-blue-600"
                      >
                        View Details
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          );
        })()}
      </div>

      {/* Report Detail Modal */}
      {showReportModal && selectedReport && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-8 max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-[#2d5016]">Report Details - {selectedReport.reportId}</h2>
              <button
                onClick={() => {
                  setShowReportModal(false);
                  setSelectedReport(null);
                  setAdminNotes('');
                }}
                className="text-gray-500 hover:text-gray-700 text-2xl"
              >
                ×
              </button>
            </div>

            <div className="space-y-4 mb-6">
              <div>
                <strong>Report Type:</strong> {selectedReport.reportType}
              </div>
              <div>
                <strong>Issue Type:</strong> {selectedReport.issueType}
              </div>
              <div>
                <strong>Description:</strong>
                <p className="mt-1 p-3 bg-gray-50 rounded">{selectedReport.description}</p>
              </div>
              {selectedReport.screenshots && selectedReport.screenshots.length > 0 && (
                <div>
                  <strong className="block mb-2">Screenshots:</strong>
                  <div className="flex flex-wrap gap-2">
                    {selectedReport.screenshots.map((screenshot, index) => (
                      <img
                        key={index}
                        src={`http://localhost:5000/${screenshot}`}
                        alt={`Screenshot ${index + 1}`}
                        className="w-32 h-32 object-cover rounded border border-gray-300 cursor-pointer hover:opacity-80"
                        onClick={() => window.open(`http://localhost:5000/${screenshot}`, '_blank')}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mb-6">
              <label className="block mb-2 text-gray-700 font-medium">Admin Notes</label>
              <textarea
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                placeholder="Add notes about this report..."
              />
            </div>

            <div className="flex gap-4">
              <button
                onClick={() => handleUpdateReport(selectedReport._id, 'pending')}
                className="flex-1 bg-yellow-500 text-white px-4 py-2 rounded hover:bg-yellow-600"
              >
                Mark as Pending
              </button>
              <button
                onClick={() => handleUpdateReport(selectedReport._id, 'on_work')}
                className="flex-1 bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
              >
                Mark as On Work
              </button>
              <button
                onClick={() => handleUpdateReport(selectedReport._id, 'solved')}
                className="flex-1 bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600"
              >
                Mark as Solved
              </button>
              <button
                onClick={() => handleUpdateReport(selectedReport._id, 'rejected')}
                className="flex-1 bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600"
              >
                Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;


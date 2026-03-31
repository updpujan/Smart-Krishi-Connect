import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import { RoleApplication, Report } from '../../types';
import SupportAttachmentList from '../../components/Admin/SupportAttachmentList';
import SupportDetailsModal from '../../components/Admin/SupportDetailsModal';
import ReviewReasonModal from '../../components/Admin/ReviewReasonModal';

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
  const [updatingReport, setUpdatingReport] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState<RoleApplication | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);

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
      setReviewLoading(true);
      const response = await api.put(`/role-applications/${id}`, { status, rejectionReason: reason });
      if (response.data.success) {
        await fetchDashboardData();
        return true;
      }
    } catch (error) {
      console.error('Error reviewing application:', error);
    } finally {
      setReviewLoading(false);
    }

    return false;
  };

  const handleUpdateReport = async (id: string, status: 'on_work' | 'solved' | 'rejected', reason?: string) => {
    setUpdatingReport(true);
    try {
      const response = await api.put(`/reports/${id}`, { status, reason });
      if (response.data.success) {
        const updatedReport = response.data.data as Report;
        setReports((currentReports) => currentReports.map((report) => (
          report._id === updatedReport._id ? updatedReport : report
        )));
        setSelectedReport(updatedReport);
        await fetchDashboardData();
      }
    } catch (error) {
      console.error('Error updating report:', error);
      throw new Error(
        axios.isAxiosError(error)
          ? error.response?.data?.message || 'Failed to update the support request'
          : 'Failed to update the support request'
      );
    } finally {
      setUpdatingReport(false);
    }
  };

  const handleViewReport = (report: Report) => {
    setSelectedReport(report);
    setShowReportModal(true);
  };

  const openRejectModal = (application: RoleApplication) => {
    setSelectedApplication(application);
    setRejectionReason('');
    setShowRejectModal(true);
  };

  const closeRejectModal = () => {
    if (reviewLoading) {
      return;
    }

    setShowRejectModal(false);
    setSelectedApplication(null);
    setRejectionReason('');
  };

  const confirmReject = async () => {
    if (!selectedApplication || !rejectionReason.trim()) {
      return;
    }

    const success = await handleReviewApplication(selectedApplication._id, 'rejected', rejectionReason.trim());
    if (success) {
      closeRejectModal();
    }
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
    <div className="page-shell-wide space-y-8 lg:space-y-10">
      {stats && (
        <div className="mb-12 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 text-center shadow-sm sm:p-6">
            <h3 className="mb-3 text-sm uppercase tracking-wide text-gray-600">Total Users</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.users?.total || 0}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 text-center shadow-sm sm:p-6">
            <h3 className="mb-3 text-sm uppercase tracking-wide text-gray-600">Farmers</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.users?.farmers || 0}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 text-center shadow-sm sm:p-6">
            <h3 className="mb-3 text-sm uppercase tracking-wide text-gray-600">Organizations</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.users?.organizations || 0}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 text-center shadow-sm sm:p-6">
            <h3 className="mb-3 text-sm uppercase tracking-wide text-gray-600">Experts</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.users?.experts || 0}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 text-center shadow-sm sm:p-6">
            <h3 className="mb-3 text-sm uppercase tracking-wide text-gray-600">Pending Applications (Role)</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.applications?.pending || 0}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 text-center shadow-sm sm:p-6">
            <h3 className="mb-3 text-sm uppercase tracking-wide text-gray-600">Pending Reports (Issues)</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.reports?.pending || 0}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 text-center shadow-sm sm:p-6">
            <h3 className="mb-3 text-sm uppercase tracking-wide text-gray-600">Total Products</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.marketplace?.products || 0}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 text-center shadow-sm sm:p-6">
            <h3 className="mb-3 text-sm uppercase tracking-wide text-gray-600">Total Jobs</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.jobs?.total || 0}</p>
          </div>
        </div>
        
      )}

      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6 lg:p-8">
        <h2 className="text-[#2d5016] mb-6 text-2xl font-semibold">Role Applications</h2>
        
        {/* Tabs */}
        <div className="mb-6 flex min-w-max gap-2 overflow-x-auto border-b border-gray-200 pb-1">
          <button
            onClick={() => setActiveTab('all')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${
              activeTab === 'all'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
            }`}
          >
            All ({applications.length})
          </button>
          <button
            onClick={() => setActiveTab('pending')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${
              activeTab === 'pending'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
            }`}
          >
            Pending ({applications.filter(app => app.status === 'pending').length})
          </button>
          <button
            onClick={() => setActiveTab('approved')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${
              activeTab === 'approved'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
            }`}
          >
            Approved ({applications.filter(app => app.status === 'approved').length})
          </button>
          <button
            onClick={() => setActiveTab('rejected')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${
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
                <div key={app._id} className="rounded-2xl border border-gray-200 p-4 sm:p-6">
                  <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
                    <div className="flex-1 space-y-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <h4 className="text-[#2d5016] text-lg font-semibold">{app.user.name}</h4>
                        <span className={`px-3 py-1 rounded text-xs font-medium ${
                          app.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                          app.status === 'approved' ? 'bg-green-100 text-green-800' :
                          'bg-red-100 text-red-800'
                        }`}>
                          {app.status.charAt(0).toUpperCase() + app.status.slice(1)}
                        </span>
                      </div>
                      <div className="space-y-1.5 text-sm leading-6 text-gray-600">
                        <p><strong className="font-medium text-gray-800">Email:</strong> {app.user.email}</p>
                        {app.user.phone && <p><strong className="font-medium text-gray-800">Phone:</strong> {app.user.phone}</p>}
                        <p><strong className="font-medium text-gray-800">Role:</strong> <span className="capitalize">{app.role}</span></p>
                        <p><strong className="font-medium text-gray-800">Applied:</strong> {app.createdAt ? new Date(app.createdAt).toLocaleString() : 'N/A'}</p>
                      </div>
                      
                      {app.status !== 'pending' && (
                        <div className="rounded-xl bg-gray-50 p-4">
                          <div className="space-y-2 text-sm leading-6 text-gray-600">
                          <p>
                            <strong>Reviewed by:</strong> {typeof app.reviewedBy === 'object' && app.reviewedBy ? app.reviewedBy.name : 'N/A'}
                          </p>
                          {app.reviewedAt && (
                            <p>
                              <strong>Reviewed on:</strong> {new Date(app.reviewedAt).toLocaleString()}
                            </p>
                          )}
                          {app.status === 'rejected' && app.rejectionReason && (
                            <p className="text-red-600">
                              <strong>Rejection Reason:</strong> {app.rejectionReason}
                            </p>
                          )}
                          </div>
                        </div>
                      )}

                      {app.additionalInfo && Object.keys(app.additionalInfo).length > 0 && (() => {
                        const formattedInfo = formatAdditionalInfo(app.additionalInfo);
                        return (
                          <div className="rounded-xl bg-gray-50 p-4">
                            <strong className="block mb-2">Additional Info:</strong>
                            {formattedInfo.length > 0 ? (
                              <div className="mt-2 space-y-2">
                                {formattedInfo.map((item, index) => (
                                  <div key={index} className="text-sm leading-6">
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
                                    <div key={key} className="text-sm leading-6">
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
                        <div>
                          <strong className="block mb-2">Documents:</strong>
                          <div className="flex flex-wrap gap-2">
                            {app.documents.map((doc, index) => (
                              <button
                                key={index}
                                onClick={() => handleViewDocument(typeof doc === 'string' ? doc : doc.path)}
                                className="rounded-lg bg-green-100 px-3 py-2 text-sm text-[#2d5016] transition-colors hover:bg-green-200"
                              >
                                View Document {index + 1}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                    
                    {app.status === 'pending' && (
                      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row xl:flex-col">
                        <button
                          onClick={() => { void handleReviewApplication(app._id, 'approved'); }}
                          disabled={reviewLoading}
                          className="rounded-lg bg-green-500 px-4 py-2 text-white transition-colors hover:bg-green-600 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => openRejectModal(app)}
                          disabled={reviewLoading}
                          className="rounded-lg bg-red-500 px-4 py-2 text-white transition-colors hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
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
      <div className="mt-8 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6 lg:p-8">
        <h2 className="text-[#2d5016] mb-6 text-2xl font-semibold">Reports</h2>
        
        {/* Report Tabs */}
        <div className="mb-6 flex min-w-max gap-2 overflow-x-auto border-b border-gray-200 pb-1">
          <button
            onClick={() => setActiveReportTab('all')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${
              activeReportTab === 'all'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
            }`}
          >
            All ({reports.length})
          </button>
          <button
            onClick={() => setActiveReportTab('pending')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${
              activeReportTab === 'pending'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
            }`}
          >
            Pending ({reports.filter(r => r.status === 'pending').length})
          </button>
          <button
            onClick={() => setActiveReportTab('on_work')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${
              activeReportTab === 'on_work'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
            }`}
          >
            On Work ({reports.filter(r => r.status === 'on_work').length})
          </button>
          <button
            onClick={() => setActiveReportTab('solved')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${
              activeReportTab === 'solved'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
            }`}
          >
            Solved ({reports.filter(r => r.status === 'solved').length})
          </button>
          <button
            onClick={() => setActiveReportTab('rejected')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${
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
                <div key={report._id} className="rounded-2xl border border-gray-200 p-4 sm:p-6">
                  <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
                    <div className="flex-1 space-y-4">
                      <div className="flex flex-wrap items-center gap-3">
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
                      <div className="space-y-1.5 text-sm leading-6 text-gray-600">
                        <p><strong className="font-medium text-gray-800">Reported by:</strong> {report.reportedBy.name} ({report.reportedBy.email})</p>
                        <p><strong className="font-medium text-gray-800">Issue Type:</strong> {report.issueType}</p>
                        <p><strong className="font-medium text-gray-800">Description:</strong> {report.description}</p>
                        {report.reportedUser && (
                          <p><strong className="font-medium text-gray-800">Reported User:</strong> {typeof report.reportedUser === 'object' ? report.reportedUser.name : 'N/A'}</p>
                        )}
                        {report.referenceType && (
                          <p><strong className="font-medium text-gray-800">Reference:</strong> {report.referenceType} {report.referenceId ? `(ID: ${report.referenceId})` : ''}</p>
                        )}
                        <p><strong className="font-medium text-gray-800">Submitted:</strong> {report.createdAt ? new Date(report.createdAt).toLocaleString() : 'N/A'}</p>
                      </div>
                      
                      {report.screenshots && report.screenshots.length > 0 && (
                        <div className="mt-4">
                          <strong className="block mb-2">Attachments:</strong>
                          <SupportAttachmentList attachments={report.screenshots} imageClassName="h-24 w-24" />
                        </div>
                      )}

                      {report.adminNotes && (
                        <div className="rounded-xl bg-gray-50 p-4">
                          <strong className="block mb-1">Recorded Reason:</strong>
                          <p className="text-sm leading-6 text-gray-600">{report.adminNotes}</p>
                        </div>
                      )}

                      {report.reviewedBy && (
                        <div className="text-sm leading-6 text-gray-600">
                          <strong>Reviewed by:</strong> {typeof report.reviewedBy === 'object' ? report.reviewedBy.name : 'N/A'}
                          {report.reviewedAt && ` on ${new Date(report.reviewedAt).toLocaleString()}`}
                        </div>
                      )}
                    </div>
                    
                    <div className="flex flex-col gap-2">
                      <button
                        onClick={() => handleViewReport(report)}
                        className="rounded-lg bg-blue-500 px-4 py-2 text-white transition-colors hover:bg-blue-600"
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

      <SupportDetailsModal
        report={selectedReport}
        open={showReportModal}
        isSubmitting={updatingReport}
        onClose={() => {
          setShowReportModal(false);
          setSelectedReport(null);
        }}
        onTransition={handleUpdateReport}
      />

      <ReviewReasonModal
        open={showRejectModal}
        title="Reject Role Application"
        description={selectedApplication ? `Provide a short reason for rejecting ${selectedApplication.user.name}'s request.` : 'Provide a short reason for rejecting this role application.'}
        value={rejectionReason}
        confirmLabel="Reject Application"
        confirmTone="danger"
        submitting={reviewLoading}
        onChange={setRejectionReason}
        onClose={closeRejectModal}
        onConfirm={() => { void confirmReject(); }}
      />
    </div>
  );
};

export default AdminDashboard;

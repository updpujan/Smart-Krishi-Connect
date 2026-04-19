import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { RoleApplication } from '../../types';
import ReviewReasonModal from '../../components/Admin/ReviewReasonModal';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';

const AdminRoleRequestsPage: React.FC = () => {
  const [applications, setApplications] = useState<RoleApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [showDocumentModal, setShowDocumentModal] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<{ path: string; type: string } | null>(null);
  const [selectedApplication, setSelectedApplication] = useState<RoleApplication | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);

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

  const handleViewDocument = (documentPath: string, documentType: string = 'Document') => {
    setSelectedDocument({ path: documentPath, type: documentType });
    setShowDocumentModal(true);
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
      setReviewLoading(true);
      const response = await api.put(`/role-applications/${id}`, { status, rejectionReason: reason });
      if (response.data.success) {
        await fetchApplications();
        showSuccessToast(`Application ${status} successfully.`);
        return true;
      }
    } catch (error) {
      console.error('Error reviewing application:', error);
      showErrorToast('Failed to review application.');
    } finally {
      setReviewLoading(false);
    }

    return false;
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

  if (loading) {
    return <div className="flex items-center justify-center h-full">Loading...</div>;
  }

  const filteredApps = activeTab === 'all'
    ? applications
    : applications.filter(app => app.status === activeTab);

  return (
    <div className="page-shell-wide space-y-6">
      <div className="mb-8">
        <h1 className="mb-2 text-2xl font-bold text-gray-800 sm:text-3xl">Role Request Management</h1>
        <p className="text-gray-600">Review and manage role application requests</p>
      </div>

      {/* Tabs */}
      <div className="mb-6 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="flex min-w-max gap-2 overflow-x-auto border-b border-gray-200 pb-1">
          <button
            onClick={() => setActiveTab('all')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${activeTab === 'all'
              ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
              : 'text-gray-600 hover:text-[#2d5016]'
              }`}
          >
            All ({applications.length})
          </button>
          <button
            onClick={() => setActiveTab('pending')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${activeTab === 'pending'
              ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
              : 'text-gray-600 hover:text-[#2d5016]'
              }`}
          >
            Pending ({applications.filter(app => app.status === 'pending').length})
          </button>
          <button
            onClick={() => setActiveTab('approved')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${activeTab === 'approved'
              ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
              : 'text-gray-600 hover:text-[#2d5016]'
              }`}
          >
            Approved ({applications.filter(app => app.status === 'approved').length})
          </button>
          <button
            onClick={() => setActiveTab('rejected')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${activeTab === 'rejected'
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
        <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm sm:p-8">
          <p className="text-gray-600">No {activeTab === 'all' ? '' : activeTab} applications found</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredApps.map((app) => (
            <div key={app._id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
                <div className="flex-1 space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <h4 className="text-[#2d5016] text-lg font-semibold">{app.user.name}</h4>
                    <span className={`px-3 py-1 rounded text-xs font-medium ${app.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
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
                      <div className="mt-4 rounded-xl bg-gray-50 p-4">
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
                    <div className="mt-4">
                      <strong className="block mb-2">Documents:</strong>
                      <div className="flex flex-wrap gap-2">
                        {app.documents.map((doc, index) => {
                          // Handle both new format (object) and legacy format (string)
                          const isObject = typeof doc === 'object' && doc !== null;
                          const docPath = isObject ? (doc as any).path : doc;
                          const docType = isObject ? ((doc as any).documentTypeDisplay || (doc as any).documentType || 'Document') : 'Document';

                          return (
                            <button
                              key={index}
                              onClick={() => handleViewDocument(docPath, docType)}
                              className="flex items-center gap-2 rounded-lg bg-green-100 px-3 py-2 text-left text-sm text-[#2d5016] transition-colors hover:bg-green-200"
                            >
                              <span className="font-medium">{docType}</span>
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                              </svg>
                            </button>
                          );
                        })}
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
      )}

      {/* Document Viewer Modal */}
      {showDocumentModal && selectedDocument && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-3 sm:p-4">
          <div className="flex min-h-full items-start justify-center sm:items-center">
          <div className="flex max-h-[calc(100vh-1.5rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-h-[calc(100vh-2rem)]">
            {/* Modal Header */}
            <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-lg font-semibold text-[#2d5016] sm:text-xl">
                {selectedDocument.type}
              </h3>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={`http://localhost:5000/${selectedDocument.path}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-[#2d5016] hover:underline text-sm font-medium"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                  Open in New Tab
                </a>
                <button
                  onClick={() => {
                    setShowDocumentModal(false);
                    setSelectedDocument(null);
                  }}
                  className="text-gray-500 hover:text-gray-700 text-2xl font-light border-none bg-transparent cursor-pointer"
                >
                  ×
                </button>
              </div>
            </div>

            {/* Document Content */}
            <div className="flex-1 overflow-auto bg-gray-100 p-3 sm:p-4">
              {(() => {
                const documentUrl = `http://localhost:5000/${selectedDocument.path}`;
                const isPdf = selectedDocument.path.toLowerCase().endsWith('.pdf');
                const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(selectedDocument.path);
                const isDoc = /\.(doc|docx)$/i.test(selectedDocument.path);

                if (isPdf) {
                  return (
                    <iframe
                      src={documentUrl}
                      className="h-[60vh] w-full rounded border border-gray-300 sm:h-[70vh]"
                      title="PDF Document Viewer"
                    />
                  );
                } else if (isImage) {
                  return (
                    <div className="flex justify-center items-center">
                      <img
                        src={documentUrl}
                        alt={selectedDocument.type}
                        className="max-w-full max-h-[70vh] object-contain rounded shadow-lg"
                      />
                    </div>
                  );
                } else if (isDoc) {
                  return (
                    <div className="text-center py-12">
                      <svg className="w-16 h-16 mx-auto text-gray-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <p className="text-gray-600 mb-4">Word documents cannot be previewed in the browser.</p>
                      <a
                        href={documentUrl}
                        download
                        className="inline-flex items-center gap-2 bg-[#2d5016] text-white px-4 py-2 rounded hover:bg-[#1e3a0f] transition-colors no-underline"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        Download Document
                      </a>
                    </div>
                  );
                } else {
                  return (
                    <div className="text-center py-12">
                      <p className="text-gray-600 mb-4">Preview not available for this file type.</p>
                      <a
                        href={documentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#2d5016] hover:underline font-medium"
                      >
                        Download / Open File
                      </a>
                    </div>
                  );
                }
              })()}
            </div>

            {/* Modal Footer */}
            <div className="break-all border-t border-gray-200 p-4 text-sm text-gray-500">
              File: {selectedDocument.path.split('/').pop()}
            </div>
          </div>
          </div>
        </div>
      )}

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

export default AdminRoleRequestsPage;

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import api from '../../utils/api';
import { Report } from '../../types';
import SupportAttachmentList from '../../components/Admin/SupportAttachmentList';
import SupportDetailsModal from '../../components/Admin/SupportDetailsModal';

const AdminReportsPage: React.FC = () => {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'on_work' | 'solved' | 'rejected'>('all');
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async (selectedReportId?: string) => {
    try {
      const response = await api.get('/reports');
      if (response.data.success) {
        const nextReports = response.data.data as Report[];
        setReports(nextReports);

        if (selectedReportId) {
          const refreshedSelectedReport = nextReports.find((report) => report._id === selectedReportId) || null;
          setSelectedReport(refreshedSelectedReport);
        }
      }
    } catch (error) {
      console.error('Error fetching reports:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateReport = async (id: string, status: 'on_work' | 'solved' | 'rejected', reason?: string) => {
    setSubmitting(true);
    try {
      const response = await api.put(`/reports/${id}`, { status, reason });
      if (response.data.success) {
        const updatedReport = response.data.data as Report;
        setReports((currentReports) => currentReports.map((report) => (
          report._id === updatedReport._id ? updatedReport : report
        )));
        setSelectedReport(updatedReport);
        await fetchReports(updatedReport._id);
      }
    } catch (error) {
      console.error('Error updating report:', error);
      throw new Error(
        axios.isAxiosError(error)
          ? error.response?.data?.message || 'Failed to update the support request'
          : 'Failed to update the support request'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewReport = (report: Report) => {
    setSelectedReport(report);
    setShowReportModal(true);
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full">Loading...</div>;
  }

  const filteredReports = activeTab === 'all'
    ? reports
    : reports.filter(r => r.status === activeTab);

  return (
    <div className="page-shell-wide space-y-6">
      <div className="mb-8">
        <h1 className="mb-2 text-2xl font-bold text-gray-800 sm:text-3xl">Support Management</h1>
        <p className="text-gray-600">Manage and review user support issues</p>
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
            All ({reports.length})
          </button>
          <button
            onClick={() => setActiveTab('pending')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${activeTab === 'pending'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
              }`}
          >
            Pending ({reports.filter(r => r.status === 'pending').length})
          </button>
          <button
            onClick={() => setActiveTab('on_work')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${activeTab === 'on_work'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
              }`}
          >
            On Work ({reports.filter(r => r.status === 'on_work').length})
          </button>
          <button
            onClick={() => setActiveTab('solved')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${activeTab === 'solved'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
              }`}
          >
            Solved ({reports.filter(r => r.status === 'solved').length})
          </button>
          <button
            onClick={() => setActiveTab('rejected')}
            className={`whitespace-nowrap px-4 py-2 font-medium transition-colors ${activeTab === 'rejected'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
              }`}
          >
            Rejected ({reports.filter(r => r.status === 'rejected').length})
          </button>
        </div>
      </div>

      {/* Reports List */}
      {filteredReports.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm sm:p-8">
          <p className="text-gray-600">No {activeTab === 'all' ? '' : activeTab} support issues found</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredReports.map((report) => (
            <div key={report._id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
                <div className="flex-1 space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <h4 className="text-[#2d5016] text-lg font-semibold">Support ID: {report.reportId}</h4>
                    <span className={`px-3 py-1 rounded text-xs font-medium ${report.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                        report.status === 'on_work' ? 'bg-blue-100 text-blue-800' :
                          report.status === 'solved' ? 'bg-green-100 text-green-800' :
                            'bg-red-100 text-red-800'
                      }`}>
                      {report.status.replace('_', ' ').toUpperCase()}
                    </span>
                    <span className={`px-3 py-1 rounded text-xs font-medium ${report.reportType === 'user' ? 'bg-purple-100 text-purple-800' :
                        report.reportType === 'system' ? 'bg-orange-100 text-orange-800' :
                          'bg-gray-100 text-gray-800'
                      }`}>
                      {report.reportType.toUpperCase()}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-sm leading-6 text-gray-600">
                    <p><strong className="font-medium text-gray-800">Submitted by:</strong> {report.reportedBy.name} ({report.reportedBy.email})</p>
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
                      <strong>Latest admin action:</strong> {typeof report.reviewedBy === 'object' ? report.reviewedBy.name : 'Admin'}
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
      )}

      <SupportDetailsModal
        report={selectedReport}
        open={showReportModal}
        isSubmitting={submitting}
        onClose={() => {
          setShowReportModal(false);
          setSelectedReport(null);
        }}
        onTransition={handleUpdateReport}
      />
    </div>
  );
};

export default AdminReportsPage;

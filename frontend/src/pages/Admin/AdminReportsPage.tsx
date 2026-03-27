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
    <div className="p-8 min-h-full">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Support Management</h1>
        <p className="text-gray-600">Manage and review user support issues</p>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-md p-4 mb-6">
        <div className="flex gap-2 border-b border-gray-200">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-4 py-2 font-medium transition-colors ${activeTab === 'all'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
              }`}
          >
            All ({reports.length})
          </button>
          <button
            onClick={() => setActiveTab('pending')}
            className={`px-4 py-2 font-medium transition-colors ${activeTab === 'pending'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
              }`}
          >
            Pending ({reports.filter(r => r.status === 'pending').length})
          </button>
          <button
            onClick={() => setActiveTab('on_work')}
            className={`px-4 py-2 font-medium transition-colors ${activeTab === 'on_work'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
              }`}
          >
            On Work ({reports.filter(r => r.status === 'on_work').length})
          </button>
          <button
            onClick={() => setActiveTab('solved')}
            className={`px-4 py-2 font-medium transition-colors ${activeTab === 'solved'
                ? 'border-b-2 border-[#2d5016] text-[#2d5016]'
                : 'text-gray-600 hover:text-[#2d5016]'
              }`}
          >
            Solved ({reports.filter(r => r.status === 'solved').length})
          </button>
          <button
            onClick={() => setActiveTab('rejected')}
            className={`px-4 py-2 font-medium transition-colors ${activeTab === 'rejected'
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
        <div className="bg-white rounded-lg shadow-md p-8 text-center">
          <p className="text-gray-600">No {activeTab === 'all' ? '' : activeTab} support issues found</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredReports.map((report) => (
            <div key={report._id} className="bg-white rounded-lg shadow-md p-6">
              <div className="flex justify-between items-start gap-8 flex-col md:flex-row">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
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
                  <p className="text-gray-600 mb-1"><strong>Submitted by:</strong> {report.reportedBy.name} ({report.reportedBy.email})</p>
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
                      <strong className="block mb-2">Attachments:</strong>
                      <SupportAttachmentList attachments={report.screenshots} imageClassName="h-24 w-24" />
                    </div>
                  )}

                  {report.adminNotes && (
                    <div className="mt-4 p-3 bg-gray-50 rounded">
                      <strong className="block mb-1">Recorded Reason:</strong>
                      <p className="text-sm text-gray-600">{report.adminNotes}</p>
                    </div>
                  )}

                  {report.reviewedBy && (
                    <div className="mt-2 text-sm text-gray-600">
                      <strong>Latest admin action:</strong> {typeof report.reviewedBy === 'object' ? report.reviewedBy.name : 'Admin'}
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

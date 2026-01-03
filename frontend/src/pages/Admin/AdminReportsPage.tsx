import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { Report } from '../../types';

const AdminReportsPage: React.FC = () => {
  const navigate = useNavigate();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'on_work' | 'solved' | 'rejected'>('all');
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');
  const [modalStatus, setModalStatus] = useState<'pending' | 'on_work' | 'solved' | 'rejected'>('pending');

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      const response = await api.get('/reports');
      if (response.data.success) {
        setReports(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching reports:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateReport = async (id: string, status: 'pending' | 'on_work' | 'solved' | 'rejected') => {
    try {
      const response = await api.put(`/reports/${id}`, { status, adminNotes });
      if (response.data.success) {
        fetchReports();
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
    setModalStatus(report.status);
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
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Reports Management</h1>
        <p className="text-gray-600">Manage and review user reports</p>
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
          <p className="text-gray-600">No {activeTab === 'all' ? '' : activeTab} reports found</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredReports.map((report) => (
            <div key={report._id} className="bg-white rounded-lg shadow-md p-6">
              <div className="flex justify-between items-start gap-8 flex-col md:flex-row">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h4 className="text-[#2d5016] text-lg font-semibold">Report ID: {report.reportId}</h4>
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

            <div className="mb-6">
              <label className="block mb-2 text-gray-700 font-medium">Status</label>
              <select
                value={modalStatus}
                onChange={(e) => setModalStatus(e.target.value as 'pending' | 'on_work' | 'solved' | 'rejected')}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016] bg-white"
              >
                <option value="pending">Pending</option>
                <option value="on_work">On Work</option>
                <option value="rejected">Rejected</option>
                <option value="solved">Solved</option>
              </select>
            </div>

            <div className="flex gap-4">
              <button
                onClick={() => {
                  setShowReportModal(false);
                  setSelectedReport(null);
                  setAdminNotes('');
                }}
                className="flex-1 bg-gray-300 text-gray-700 px-4 py-2 rounded hover:bg-gray-400"
              >
                Cancel
              </button>
              <button
                onClick={() => handleUpdateReport(selectedReport._id, modalStatus)}
                className="flex-1 bg-[#2d5016] text-white px-4 py-2 rounded hover:bg-[#1e3a0f]"
              >
                Update Status
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminReportsPage;


import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import { JobApplication, Job } from '../../types';
import Message from '../../components/Message';
import ReportButton from '../../components/Report/ReportButton';

const JobApplications: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isPortalView = location.pathname.startsWith('/job-portal');
  const [job, setJob] = useState<Job | null>(null);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [showMessage, setShowMessage] = useState(false);
  const [message, setMessage] = useState('');
  const [selectedApplication, setSelectedApplication] = useState<JobApplication | null>(null);
  const [reviewData, setReviewData] = useState({
    status: 'pending' as 'approved' | 'rejected',
    visitDate: '',
    appointmentDate: '',
    notes: '',
    rejectionReason: '',
  });

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      const [jobResponse, appsResponse] = await Promise.all([
        api.get(`/jobs/${id}`),
        api.get(`/jobs/${id}/applications`),
      ]);

      if (jobResponse.data.success) {
        setJob(jobResponse.data.data);
      }

      if (appsResponse.data.success) {
        setApplications(appsResponse.data.data);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApplication) return;

    try {
      const response = await api.put(
        `/jobs/${id}/applications/${selectedApplication._id}`,
        reviewData
      );

      if (response.data.success) {
        setMessage(`Application ${reviewData.status} successfully!`);
        setShowMessage(true);
        setSelectedApplication(null);
        fetchData();
      }
    } catch (error: any) {
      alert(error.response?.data?.message || 'Failed to review application');
    }
  };

  if (loading) {
    return <div className="text-center py-16 text-gray-600">Loading...</div>;
  }

  if (!job) {
    return <div className="text-center py-16 text-gray-600">Job not found</div>;
  }

  const postedById = typeof job.postedBy === 'object' ? job.postedBy._id : job.postedBy;
  if (!user || postedById !== user._id) {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded p-4 text-center">
          <h2 className="text-red-800 mb-2 text-xl font-bold">Access Denied</h2>
          <p className="text-red-600">Only the job creator can view applications</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-6xl mx-auto">
      {showMessage && (
        <Message
          message={message}
          type="success"
          onClose={() => setShowMessage(false)}
        />
      )}

      <div className="mb-6">
        <Link to={isPortalView ? `/job-portal/job/${id}` : `/jobs/${id}`} className="text-[#2d5016] hover:underline mb-4 inline-block">← Back to Job</Link>
      </div>

      <div className="mb-8">
        <h1 className="text-[#2d5016] mb-2 text-3xl font-bold">Job Applications</h1>
        <h2 className="text-xl text-gray-700">{job.title}</h2>
        <p className="text-gray-600 mt-2">Total Applications: {applications.length}</p>
      </div>

      {applications.length === 0 ? (
        <div className="bg-white p-8 rounded-lg shadow-md text-center">
          <p className="text-gray-600">No applications received yet</p>
        </div>
      ) : (
        <div className="space-y-4">
          {applications.map((app) => (
            <div key={app._id} className="bg-white p-6 rounded-lg shadow-md">
              <div className="flex justify-between items-start mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[#2d5016] text-xl font-semibold">
                      {typeof app.applicant === 'object' ? app.applicant.name : 'Unknown'}
                    </h3>
                    {typeof app.applicant === 'object' && (
                      <ReportButton
                        referenceType="other"
                        referenceId={app._id}
                        reportedUser={app.applicant._id}
                        variant="icon"
                      />
                    )}
                  </div>
                  {typeof app.applicant === 'object' && app.applicant.email && (
                    <p className="text-gray-600">{app.applicant.email}</p>
                  )}
                  {typeof app.applicant === 'object' && app.applicant.phone && (
                    <p className="text-gray-600">{app.applicant.phone}</p>
                  )}
                </div>
                <span className={`px-3 py-1 rounded text-sm font-medium ${app.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                    app.status === 'approved' ? 'bg-green-100 text-green-800' :
                      'bg-red-100 text-red-800'
                  }`}>{app.status}</span>
              </div>

              <div className="mb-4">
                <strong className="text-gray-700 block mb-2">Experience:</strong>
                <p className="text-gray-600 whitespace-pre-wrap">{app.experience}</p>
              </div>

              {app.additionalInfo && (
                <div className="mb-4">
                  <strong className="text-gray-700 block mb-2">Additional Information:</strong>
                  <p className="text-gray-600 whitespace-pre-wrap">{app.additionalInfo}</p>
                </div>
              )}

              {app.visitDate && (
                <div className="mb-2">
                  <strong className="text-gray-700">Visit Date:</strong>
                  <span className="text-gray-600 ml-2">{new Date(app.visitDate).toLocaleDateString()}</span>
                </div>
              )}

              {app.appointmentDate && (
                <div className="mb-2">
                  <strong className="text-gray-700">Appointment Date:</strong>
                  <span className="text-gray-600 ml-2">{new Date(app.appointmentDate).toLocaleDateString()}</span>
                </div>
              )}

              {app.notes && (
                <div className="mb-2">
                  <strong className="text-gray-700">Notes:</strong>
                  <p className="text-gray-600">{app.notes}</p>
                </div>
              )}

              {app.rejectionReason && (
                <div className="mb-2">
                  <strong className="text-red-700">Rejection Reason:</strong>
                  <p className="text-red-600">{app.rejectionReason}</p>
                </div>
              )}

              {app.status === 'pending' && (
                <button
                  onClick={() => {
                    setSelectedApplication(app);
                    setReviewData({
                      status: 'approved',
                      visitDate: '',
                      appointmentDate: '',
                      notes: '',
                      rejectionReason: '',
                    });
                  }}
                  className="bg-[#2d5016] text-white px-4 py-2 rounded border-none cursor-pointer font-medium transition-colors hover:bg-[#4a7c2a] mt-4"
                >
                  Review Application
                </button>
              )}

              <p className="text-gray-500 text-sm mt-4">
                Applied: {app.createdAt ? new Date(app.createdAt).toLocaleDateString() : 'N/A'}
              </p>
            </div>
          ))}
        </div>
      )}

      {selectedApplication && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <h2 className="text-[#2d5016] mb-6 text-2xl font-bold">Review Application</h2>

            <form onSubmit={handleReview}>
              <div className="mb-4">
                <label className="block mb-2 text-gray-700 font-medium">Status *</label>
                <select
                  value={reviewData.status}
                  onChange={(e) => setReviewData({ ...reviewData, status: e.target.value as 'approved' | 'rejected' })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                >
                  <option value="approved">Approve</option>
                  <option value="rejected">Reject</option>
                </select>
              </div>

              {reviewData.status === 'approved' && (
                <>
                  <div className="mb-4">
                    <label className="block mb-2 text-gray-700 font-medium">Visit Date</label>
                    <input
                      type="date"
                      value={reviewData.visitDate}
                      onChange={(e) => setReviewData({ ...reviewData, visitDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                    />
                  </div>

                  <div className="mb-4">
                    <label className="block mb-2 text-gray-700 font-medium">Appointment Date</label>
                    <input
                      type="datetime-local"
                      value={reviewData.appointmentDate}
                      onChange={(e) => setReviewData({ ...reviewData, appointmentDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                    />
                  </div>

                  <div className="mb-4">
                    <label className="block mb-2 text-gray-700 font-medium">Notes</label>
                    <textarea
                      value={reviewData.notes}
                      onChange={(e) => setReviewData({ ...reviewData, notes: e.target.value })}
                      rows={4}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                      placeholder="Additional notes or instructions..."
                    />
                  </div>
                </>
              )}

              {reviewData.status === 'rejected' && (
                <div className="mb-4">
                  <label className="block mb-2 text-gray-700 font-medium">Rejection Reason *</label>
                  <textarea
                    value={reviewData.rejectionReason}
                    onChange={(e) => setReviewData({ ...reviewData, rejectionReason: e.target.value })}
                    required
                    rows={4}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                    placeholder="Please provide a reason for rejection..."
                  />
                </div>
              )}

              <div className="flex gap-4 mt-6">
                <button type="submit" className="bg-[#2d5016] text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-[#4a7c2a]">
                  Submit Review
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedApplication(null)}
                  className="bg-gray-500 text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-gray-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default JobApplications;


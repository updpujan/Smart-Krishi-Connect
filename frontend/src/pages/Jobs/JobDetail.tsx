import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import { Job, JobApplication } from '../../types';
import Message from '../../components/Message';
import ReportButton from '../../components/Report/ReportButton';

const JobDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isPortalView = location.pathname.startsWith('/job-portal');
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [showMessage, setShowMessage] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [applicationData, setApplicationData] = useState({
    experience: '',
    additionalInfo: '',
  });
  const [hasApplied, setHasApplied] = useState(false);

  useEffect(() => {
    fetchJob();
  }, [id]);

  const fetchJob = async () => {
    try {
      const response = await api.get(`/jobs/${id}`);
      if (response.data.success) {
        const jobData = response.data.data;
        setJob(jobData);
        if (isAuthenticated && user) {
          // Check if user has applied (either in applicants array or check application)
          setHasApplied(jobData.applicants.includes(user._id));
        }
      }
    } catch (error) {
      console.error('Error fetching job:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!applicationData.experience.trim()) {
      setError('Please provide your experience');
      return;
    }

    try {
      const response = await api.post(`/jobs/${id}/apply`, applicationData);
      if (response.data.success) {
        setMessage('Application submitted successfully!');
        setShowMessage(true);
        setShowApplyForm(false);
        setHasApplied(true);
        fetchJob();
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to submit application');
    }
  };

  if (loading) {
    return <div className="text-center py-16 text-gray-600">Loading...</div>;
  }

  if (!job) {
    return <div className="text-center py-16 text-gray-600">Job not found</div>;
  }

  const isJobCreator = isAuthenticated && user && job && (
    (typeof job.postedBy === 'object' && job.postedBy._id === user._id) ||
    (typeof job.postedBy === 'string' && job.postedBy === user._id)
  );

  return (
    <div className="p-8 max-w-4xl mx-auto">
      {showMessage && (
        <Message
          message={message}
          type="success"
          onClose={() => setShowMessage(false)}
        />
      )}

      <div className="mb-6">
        <Link to={isPortalView ? '/job-portal/jobs' : '/jobs'} className="text-[#2d5016] hover:underline mb-4 inline-block">← Back to Jobs</Link>
      </div>

      <div className="bg-white p-8 rounded-lg shadow-md mb-6">
        <div className="flex justify-between items-start mb-4">
          <h1 className="text-[#2d5016] text-3xl font-bold">{job.title}</h1>
          <span className={`px-3 py-1 rounded text-sm font-medium ${job.status === 'open' ? 'bg-green-100 text-green-800' :
              job.status === 'closed' ? 'bg-red-100 text-red-800' :
                'bg-blue-100 text-blue-800'
            }`}>{job.status}</span>
        </div>

        <div className="mb-6">
          <p className="text-gray-600 leading-relaxed whitespace-pre-wrap">{job.description}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {job.location && (job.location.city || job.location.district) && (
            <div>
              <strong className="text-gray-700">Location:</strong>
              <p className="text-gray-600">{job.location.city || job.location.district}</p>
            </div>
          )}
          {job.salary && (
            <div>
              <strong className="text-gray-700">Salary:</strong>
              <p className="text-gray-600">
                Rs. {job.salary.min} - {job.salary.max} {job.salary.currency}
              </p>
            </div>
          )}
          {job.deadline && (
            <div>
              <strong className="text-gray-700">Deadline:</strong>
              <p className="text-gray-600">{new Date(job.deadline).toLocaleDateString()}</p>
            </div>
          )}
          <div>
            <strong className="text-gray-700">Category:</strong>
            <p className="text-gray-600 capitalize">{job.category}</p>
          </div>
        </div>

        {job.requirements && job.requirements.length > 0 && (
          <div className="mb-6">
            <strong className="text-gray-700 block mb-2">Requirements:</strong>
            <ul className="list-disc pl-6 text-gray-600">
              {job.requirements.map((req, index) => (
                <li key={index}>{req}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="pt-4 border-t border-gray-200">
          <div className="flex justify-between items-center">
            <p className="text-gray-600">
              <strong>Posted by:</strong> {typeof job.postedBy === 'object' ? job.postedBy.name : 'Unknown'}
              {typeof job.postedBy === 'object' && job.postedBy.organizationName && ` (${job.postedBy.organizationName})`}
            </p>
            <ReportButton
              referenceType="job"
              referenceId={job._id}
              reportedUser={typeof job.postedBy === 'object' ? job.postedBy._id : undefined}
              variant="link"
            />
          </div>
        </div>
      </div>

      {isJobCreator && (
        <div className="bg-white p-8 rounded-lg shadow-md mb-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-[#2d5016] text-2xl font-bold">Applications</h2>
            <Link
              to={isPortalView ? `/job-portal/job/${id}/applications` : `/jobs/${id}/applications`}
              className="bg-[#2d5016] text-white px-4 py-2 rounded no-underline transition-colors hover:bg-[#4a7c2a]"
            >
              View Applications ({job.applicants.length})
            </Link>
          </div>
        </div>
      )}

      {!isJobCreator && isAuthenticated && job.status === 'open' && (
        <div className="bg-white p-8 rounded-lg shadow-md">
          {hasApplied ? (
            <div className="bg-blue-50 border border-blue-200 rounded p-4 text-center">
              <p className="text-blue-800 font-medium">You have already applied for this job</p>
            </div>
          ) : showApplyForm ? (
            <form onSubmit={handleApply}>
              <h2 className="text-[#2d5016] mb-4 text-xl font-bold">Apply for this Job</h2>

              <div className="mb-4">
                <label className="block mb-2 text-gray-700 font-medium">Your Experience *</label>
                <textarea
                  value={applicationData.experience}
                  onChange={(e) => setApplicationData({ ...applicationData, experience: e.target.value })}
                  required
                  rows={6}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                  placeholder="Describe your relevant experience, skills, and qualifications..."
                />
              </div>

              <div className="mb-4">
                <label className="block mb-2 text-gray-700 font-medium">Additional Information</label>
                <textarea
                  value={applicationData.additionalInfo}
                  onChange={(e) => setApplicationData({ ...applicationData, additionalInfo: e.target.value })}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-[#2d5016]"
                  placeholder="Any additional information you'd like to share..."
                />
              </div>

              {error && <div className="text-red-500 mb-4 p-3 bg-red-50 rounded">{error}</div>}

              <div className="flex gap-4">
                <button type="submit" className="bg-green-500 text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-green-600">
                  Submit Application
                </button>
                <button
                  type="button"
                  onClick={() => setShowApplyForm(false)}
                  className="bg-gray-500 text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-gray-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              onClick={() => setShowApplyForm(true)}
              className="w-full bg-green-500 text-white px-6 py-3 rounded border-none cursor-pointer font-medium transition-colors hover:bg-green-600"
            >
              Apply for this Job
            </button>
          )}
        </div>
      )}

      {!isAuthenticated && job.status === 'open' && (
        <div className="bg-blue-50 border border-blue-200 rounded p-4 text-center">
          <p>Please <Link to="/login" className="text-[#2d5016] font-medium hover:underline">login</Link> to apply for this job</p>
        </div>
      )}
    </div>
  );
};

export default JobDetail;


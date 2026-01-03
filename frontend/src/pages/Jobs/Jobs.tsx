import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { Job } from '../../types';
import ReportButton from '../../components/Report/ReportButton';

const Jobs: React.FC = () => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    category: '',
    search: '',
    status: 'open',
  });
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    fetchJobs();
  }, [filters]);

  const fetchJobs = async () => {
    try {
      const params = new URLSearchParams();
      if (filters.category) params.append('category', filters.category);
      if (filters.search) params.append('search', filters.search);
      if (filters.status) params.append('status', filters.status);

      const response = await api.get(`/jobs?${params.toString()}`);
      if (response.data.success) {
        setJobs(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = (jobId: string) => {
    if (!isAuthenticated) {
      alert('Please login to apply for jobs');
      return;
    }
    // Navigate to job detail page to fill application form
    window.location.href = `/jobs/${jobId}`;
  };

  if (loading) {
    return <div className="text-center py-16 text-gray-600">Loading...</div>;
  }

  const canCreateJob = isAuthenticated && user && (user.roles.includes('farmer') || user.roles.includes('organization'));

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="mb-8">
        <div className="flex justify-between items-center mb-4 flex-col sm:flex-row gap-4">
          <h1 className="text-[#2d5016] text-3xl font-bold">Job Portal</h1>
          {canCreateJob && (
            <Link
              to="/jobs/create"
              className="bg-[#2d5016] text-white px-6 py-3 rounded no-underline transition-colors hover:bg-[#4a7c2a] whitespace-nowrap"
            >
              + Create Job Post
            </Link>
          )}
        </div>
        <div className="flex gap-4 flex-wrap">
          <input
            type="text"
            placeholder="Search jobs..."
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            className="px-3 py-2 border border-gray-300 rounded text-base flex-1 min-w-[200px]"
          />
          <select
            value={filters.category}
            onChange={(e) => setFilters({ ...filters, category: e.target.value })}
            className="px-3 py-2 border border-gray-300 rounded text-base min-w-[150px]"
          >
            <option value="">All Categories</option>
            <option value="farm-worker">Farm Worker</option>
            <option value="manager">Manager</option>
            <option value="technician">Technician</option>
            <option value="other">Other</option>
          </select>
        </div>
      </div>

      {!isAuthenticated && (
        <div className="bg-blue-50 border border-blue-200 rounded p-4 mb-8 text-center">
          <p>Please <Link to="/login" className="text-[#2d5016] font-medium hover:underline">login</Link> to apply for jobs</p>
        </div>
      )}

      <div className="flex flex-col gap-6">
        {jobs.length === 0 ? (
          <div className="text-center py-16 text-gray-600">No jobs found</div>
        ) : (
          jobs.map((job) => (
            <div key={job._id} className="bg-white p-8 rounded-lg shadow-md">
              <div className="flex justify-between items-start mb-4">
                <h3 className="text-[#2d5016] flex-1 text-xl font-semibold">{job.title}</h3>
                <span className={`px-3 py-1 rounded text-xs font-medium ${
                  job.status === 'open' ? 'bg-green-100 text-green-800' :
                  job.status === 'closed' ? 'bg-red-100 text-red-800' :
                  'bg-blue-100 text-blue-800'
                }`}>{job.status}</span>
              </div>
              <p className="text-gray-600 mb-4 leading-relaxed">{job.description.substring(0, 200)}...</p>
              <div className="flex flex-wrap gap-4 mb-4 text-sm text-gray-600">
                {job.location && (
                  <span>📍 {job.location.city || job.location.district}</span>
                )}
                {job.salary && (
                  <span>💰 Rs. {job.salary.min} - {job.salary.max} {job.salary.currency}</span>
                )}
                {job.deadline && (
                  <span>📅 Deadline: {new Date(job.deadline).toLocaleDateString()}</span>
                )}
              </div>
              {job.requirements && job.requirements.length > 0 && (
                <div className="mb-4 p-4 bg-gray-50 rounded">
                  <strong className="block mb-2">Requirements:</strong>
                  <ul className="list-disc pl-6">
                    {job.requirements.map((req, index) => (
                      <li key={index}>{req}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex justify-between items-center pt-4 border-t border-gray-200 flex-col sm:flex-row gap-4">
                <div className="flex items-center gap-4">
                  <span className="text-gray-500 text-sm">Posted by: {typeof job.postedBy === 'object' ? job.postedBy.name : 'Unknown'}</span>
                  <ReportButton
                    referenceType="job"
                    referenceId={job._id}
                    reportedUser={typeof job.postedBy === 'object' ? job.postedBy._id : undefined}
                    variant="link"
                  />
                </div>
                <div className="flex gap-4 items-center">
                  <Link to={`/jobs/${job._id}`} className="bg-[#2d5016] text-white px-4 py-2 rounded no-underline transition-colors hover:bg-[#4a7c2a]">View Details</Link>
                  {isAuthenticated && job.status === 'open' && !job.applicants.includes(user?._id || '') && (
                    <button onClick={() => handleApply(job._id)} className="bg-green-500 text-white px-4 py-2 rounded border-none cursor-pointer transition-colors hover:bg-green-600">
                      Apply Now
                    </button>
                  )}
                  {isAuthenticated && job.applicants.includes(user?._id || '') && (
                    <span className="bg-blue-100 text-blue-800 px-4 py-2 rounded text-sm font-medium">Applied</span>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Jobs;

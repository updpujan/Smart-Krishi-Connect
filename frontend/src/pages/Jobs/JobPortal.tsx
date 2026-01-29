import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { Job } from '../../types';
import ReportButton from '../../components/Report/ReportButton';

const JobPortal: React.FC = () => {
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
        window.location.href = `/job-portal/job/${jobId}`;
    };

    if (loading) {
        return <div className="text-center py-16 text-gray-600">Loading...</div>;
    }

    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-[#2d5016] text-3xl font-bold mb-4">Browse Jobs</h1>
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

            <div className="flex flex-col gap-6">
                {jobs.length === 0 ? (
                    <div className="text-center py-16 text-gray-600">No jobs found</div>
                ) : (
                    jobs.map((job) => (
                        <div key={job._id} className="bg-white p-6 rounded-lg shadow-md">
                            <div className="flex justify-between items-start mb-4">
                                <h3 className="text-[#2d5016] flex-1 text-xl font-semibold">{job.title}</h3>
                                <span className={`px-3 py-1 rounded text-xs font-medium ${job.status === 'open' ? 'bg-green-100 text-green-800' :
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
                                    <span>💰 Rs. {job.salary.min} - {job.salary.max}</span>
                                )}
                                {job.deadline && (
                                    <span>📅 Deadline: {new Date(job.deadline).toLocaleDateString()}</span>
                                )}
                            </div>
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
                                    <Link to={`/job-portal/job/${job._id}`} className="bg-[#2d5016] text-white px-4 py-2 rounded no-underline hover:bg-[#4a7c2a]">View Details</Link>
                                    {isAuthenticated && job.status === 'open' && !job.applicants?.includes(user?._id || '') && (
                                        <button onClick={() => handleApply(job._id)} className="bg-green-500 text-white px-4 py-2 rounded border-none cursor-pointer hover:bg-green-600">
                                            Apply Now
                                        </button>
                                    )}
                                    {isAuthenticated && job.applicants?.includes(user?._id || '') && (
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

export default JobPortal;

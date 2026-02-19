import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';

interface JobData {
    _id: string;
    title: string;
    description: string;
    category: string;
    location?: { city?: string; district?: string };
    salary?: { min?: number; max?: number; currency?: string };
    requirements?: string[];
    postedBy: { _id: string; name: string; email: string };
    postedByType: string;
    applicants: string[];
    status: string;
    deadline?: string;
    createdAt: string;
}

interface ApplicationData {
    _id: string;
    applicant: { _id: string; name: string; email: string };
    experience: string;
    status: string;
    createdAt: string;
}

const AdminJobsPage: React.FC = () => {
    const [jobs, setJobs] = useState<JobData[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ total: 0, pages: 1 });
    const [selectedJob, setSelectedJob] = useState<JobData | null>(null);
    const [applications, setApplications] = useState<ApplicationData[]>([]);
    const [detailLoading, setDetailLoading] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);

    const fetchJobs = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.set('page', page.toString());
            params.set('limit', '20');
            if (search) params.set('search', search);
            if (statusFilter) params.set('status', statusFilter);
            if (categoryFilter) params.set('category', categoryFilter);

            const res = await api.get(`/admin/jobs-manage?${params.toString()}`);
            if (res.data.success) {
                setJobs(res.data.data.jobs);
                setPagination(res.data.data.pagination);
            }
        } catch (err) { console.error('Error fetching jobs:', err); }
        finally { setLoading(false); }
    }, [page, search, statusFilter, categoryFilter]);

    useEffect(() => { fetchJobs(); }, [fetchJobs]);
    useEffect(() => { setPage(1); }, [search, statusFilter, categoryFilter]);

    const openJobDetail = async (job: JobData) => {
        setSelectedJob(job);
        setDetailLoading(true);
        try {
            const res = await api.get(`/admin/jobs-manage/${job._id}`);
            if (res.data.success) {
                setSelectedJob(res.data.data.job);
                setApplications(res.data.data.applications);
            }
        } catch (err) { console.error('Error fetching job detail:', err); }
        finally { setDetailLoading(false); }
    };

    const handleModerate = async (action: string) => {
        if (!selectedJob) return;
        setActionLoading(true);
        try {
            await api.put(`/admin/jobs-manage/${selectedJob._id}/moderate`, { action });
            if (action === 'remove') {
                setSelectedJob(null);
            } else {
                const res = await api.get(`/admin/jobs-manage/${selectedJob._id}`);
                if (res.data.success) setSelectedJob(res.data.data.job);
            }
            fetchJobs();
        } catch (err) { console.error('Error moderating job:', err); }
        finally { setActionLoading(false); }
    };

    const getStatusBadge = (status: string) => {
        if (status === 'closed') return { label: 'Closed', color: 'bg-gray-100 text-gray-700' };
        if (status === 'filled') return { label: 'Filled', color: 'bg-blue-100 text-blue-700' };
        return { label: 'Open', color: 'bg-green-100 text-green-700' };
    };

    return (
        <div className="p-6 min-h-full">
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-800">Job Management</h1>
                <p className="text-gray-500 text-sm mt-1">Manage all job listings, view applicants, and moderate content</p>
            </div>

            {/* Search & Filters */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
                <div className="flex flex-wrap gap-3">
                    <div className="flex-1 min-w-[240px]">
                        <div className="relative">
                            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input type="text" placeholder="Search jobs..." value={search} onChange={e => setSearch(e.target.value)} className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30 focus:border-[#2d5016]" />
                        </div>
                    </div>
                    <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30">
                        <option value="">All Status</option>
                        <option value="open">Open</option>
                        <option value="closed">Closed</option>
                        <option value="filled">Filled</option>
                    </select>
                    <input type="text" placeholder="Filter by category..." value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30" />
                </div>
            </div>

            {/* Jobs Table */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-20 text-gray-500">Loading jobs...</div>
                ) : jobs.length === 0 ? (
                    <div className="flex items-center justify-center py-20 text-gray-500">No jobs found</div>
                ) : (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-200">
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Title</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Category</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Posted By</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Applicants</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Status</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Deadline</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Date</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {jobs.map(job => {
                                        const badge = getStatusBadge(job.status);
                                        return (
                                            <tr key={job._id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer" onClick={() => openJobDetail(job)}>
                                                <td className="px-4 py-3 font-medium text-gray-800 max-w-[200px] truncate">{job.title}</td>
                                                <td className="px-4 py-3 text-gray-600 capitalize">{job.category}</td>
                                                <td className="px-4 py-3 text-gray-600">{job.postedBy?.name || '—'}</td>
                                                <td className="px-4 py-3 text-gray-600">{job.applicants?.length || 0}</td>
                                                <td className="px-4 py-3"><span className={`px-2 py-1 rounded-full text-xs font-medium ${badge.color}`}>{badge.label}</span></td>
                                                <td className="px-4 py-3 text-gray-500 text-xs">{job.deadline ? new Date(job.deadline).toLocaleDateString() : '—'}</td>
                                                <td className="px-4 py-3 text-gray-500 text-xs">{new Date(job.createdAt).toLocaleDateString()}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-gray-50">
                            <span className="text-xs text-gray-500">Showing {(page - 1) * 20 + 1} to {Math.min(page * 20, pagination.total)} of {pagination.total}</span>
                            <div className="flex gap-1">
                                <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1 text-xs rounded border disabled:opacity-40 hover:bg-gray-100">Prev</button>
                                <span className="px-3 py-1 text-xs text-gray-600">Page {page} of {pagination.pages}</span>
                                <button disabled={page >= pagination.pages} onClick={() => setPage(p => p + 1)} className="px-3 py-1 text-xs rounded border disabled:opacity-40 hover:bg-gray-100">Next</button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Job Detail Modal */}
            {selectedJob && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => { setSelectedJob(null); setApplications([]); }}>
                    <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between rounded-t-2xl">
                            <h2 className="text-lg font-bold text-gray-800">Job Details</h2>
                            <button onClick={() => { setSelectedJob(null); setApplications([]); }} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
                        </div>
                        {detailLoading ? (
                            <div className="p-10 text-center text-gray-500">Loading...</div>
                        ) : (
                            <div className="p-6 space-y-6">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-800">{selectedJob.title}</h3>
                                    <p className="text-gray-500 text-sm mt-1">{selectedJob.description}</p>
                                    <div className="flex gap-2 mt-2">
                                        <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs capitalize">{selectedJob.category}</span>
                                        {(() => { const b = getStatusBadge(selectedJob.status); return <span className={`px-2 py-0.5 rounded text-xs font-medium ${b.color}`}>{b.label}</span>; })()}
                                        <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs capitalize">{selectedJob.postedByType}</span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <div className="text-xs text-gray-500">Salary Range</div>
                                        <div className="text-sm font-medium">{selectedJob.salary?.min && selectedJob.salary?.max ? `${selectedJob.salary.currency || 'NPR'} ${selectedJob.salary.min} - ${selectedJob.salary.max}` : '—'}</div>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <div className="text-xs text-gray-500">Location</div>
                                        <div className="text-sm font-medium">{selectedJob.location?.city || '—'}{selectedJob.location?.district ? `, ${selectedJob.location.district}` : ''}</div>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <div className="text-xs text-gray-500">Deadline</div>
                                        <div className="text-sm font-medium">{selectedJob.deadline ? new Date(selectedJob.deadline).toLocaleDateString() : '—'}</div>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <div className="text-xs text-gray-500">Posted By</div>
                                        <div className="text-sm font-medium">{selectedJob.postedBy?.name || '—'}</div>
                                    </div>
                                </div>

                                {selectedJob.requirements && selectedJob.requirements.length > 0 && (
                                    <div>
                                        <h4 className="text-sm font-semibold text-gray-700 mb-1">Requirements</h4>
                                        <ul className="list-disc list-inside text-sm text-gray-600 space-y-1">
                                            {selectedJob.requirements.map((r, i) => <li key={i}>{r}</li>)}
                                        </ul>
                                    </div>
                                )}

                                {/* Applications */}
                                {applications.length > 0 && (
                                    <div>
                                        <h4 className="text-sm font-semibold text-gray-700 mb-2">Applications ({applications.length})</h4>
                                        <div className="space-y-2 max-h-48 overflow-y-auto">
                                            {applications.map(app => (
                                                <div key={app._id} className="flex items-center justify-between p-2 bg-gray-50 rounded text-xs">
                                                    <div>
                                                        <span className="font-medium">{app.applicant?.name}</span>
                                                        <span className="text-gray-400 ml-2">{app.applicant?.email}</span>
                                                    </div>
                                                    <div className="flex gap-2 items-center">
                                                        <span className={`px-2 py-0.5 rounded capitalize ${app.status === 'approved' ? 'bg-green-100 text-green-700' : app.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>{app.status}</span>
                                                        <span className="text-gray-400">{new Date(app.createdAt).toLocaleDateString()}</span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Actions */}
                                <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-200">
                                    {selectedJob.status === 'open' && (
                                        <button onClick={() => handleModerate('close')} disabled={actionLoading} className="px-3 py-2 bg-orange-500 text-white rounded-lg text-xs font-medium hover:bg-orange-600 disabled:opacity-50">
                                            ⏸ Close Job
                                        </button>
                                    )}
                                    <button onClick={() => { if (window.confirm('Are you sure you want to remove this job?')) handleModerate('remove'); }} disabled={actionLoading} className="px-3 py-2 bg-red-600 text-white rounded-lg text-xs font-medium hover:bg-red-700 disabled:opacity-50">
                                        🗑 Remove Job
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminJobsPage;

import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

interface JobData {
    _id: string;
    title: string;
    description: string;
    category: string[];
    location?: { city?: string; district?: string };
    salary?: { type: 'negotiable' | 'amount' | 'both'; amount?: number; currency?: string };
    requirements?: string[];
    postedBy: { _id: string; name: string; email: string };
    postedByType: string;
    applicants: string[];
    status: string;
    deletedBy?: { _id: string; name: string };
    deadline?: string;
    createdAt: string;
}

interface CustomFieldAnswerData {
    fieldLabel: string;
    fieldType: string;
    value: string;
    originalFileName?: string;
}

interface ApplicationData {
    _id: string;
    applicant: { _id: string; name: string; email: string };
    documents?: string[];
    customFieldAnswers?: CustomFieldAnswerData[];
    status: string;
    appointmentDate?: string;
    notes?: string;
    createdAt: string;
}

const formatSalary = (salary?: JobData['salary']) => {
    if (!salary || !salary.type) return 'N/A';
    if (salary.type === 'negotiable') return 'Negotiable';
    const formatted = salary.amount ? `${salary.currency || 'NPR'} ${salary.amount.toLocaleString()}` : '';
    if (salary.type === 'amount') return formatted;
    if (salary.type === 'both') return `${formatted} (Negotiable)`;
    return 'N/A';
};

const AdminJobsPage: React.FC = () => {
    const [jobs, setJobs] = useState<JobData[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);

    // Detail / Application view
    const [selectedJob, setSelectedJob] = useState<JobData | null>(null);
    const [applications, setApplications] = useState<ApplicationData[]>([]);
    const [loadingApps, setLoadingApps] = useState(false);

    const fetchJobs = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.append('page', page.toString());
            params.append('limit', '20');
            if (search) params.append('search', search);
            if (statusFilter) params.append('status', statusFilter);

            const { data } = await api.get(`/admin/jobs-manage?${params.toString()}`);
            if (data.success) {
                setJobs(data.data.jobs);
                setTotalPages(data.data.pagination.pages);
            }
        } catch (error) {
            console.error('Error fetching jobs:', error);
        } finally {
            setLoading(false);
        }
    }, [page, search, statusFilter]);

    useEffect(() => {
        fetchJobs();
    }, [fetchJobs]);

    const openJobDetail = async (job: JobData) => {
        setSelectedJob(job);
        setLoadingApps(true);
        try {
            const { data } = await api.get(`/admin/jobs-manage/${job._id}`);
            if (data.success) {
                setApplications(data.data.applications || []);
            }
        } catch (error) {
            console.error('Error:', error);
        } finally {
            setLoadingApps(false);
        }
    };

    const handleModerate = async (action: string) => {
        if (!selectedJob) return;
        if (!window.confirm(`Are you sure you want to ${action} this job?`)) return;
        try {
            await api.put(`/admin/jobs-manage/${selectedJob._id}/moderate`, { action });
            setSelectedJob(null);
            fetchJobs();
        } catch (error: any) {
            alert(error.response?.data?.message || 'Failed to moderate');
        }
    };

    const getStatusBadge = (status: string, deletedBy?: { _id: string; name: string }, postedById?: string) => {
        if (status === 'deleted') {
            const isAdminDeleted = !deletedBy || (postedById && deletedBy._id !== postedById);
            const label = isAdminDeleted ? `Admin (${deletedBy?.name || 'Admin'})` : deletedBy?.name || 'Unknown';
            return <span style={{ background: '#ffebee', color: '#c62828', padding: '0.2rem 0.6rem', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '600' }}>Deleted by {label}</span>;
        }
        const colors: Record<string, { bg: string; text: string }> = {
            open: { bg: '#e8f5e9', text: '#2e7d32' },
            closed: { bg: '#fff3e0', text: '#e65100' },
            filled: { bg: '#e3f2fd', text: '#1565c0' },
        };
        const c = colors[status] || { bg: '#f5f5f5', text: '#666' };
        return <span style={{ background: c.bg, color: c.text, padding: '0.2rem 0.6rem', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '600' }}>{status}</span>;
    };

    return (
        <div style={{ padding: '1.5rem' }}>
            <h1 style={{ fontSize: '1.5rem', fontWeight: '700', marginBottom: '1rem' }}>Job Management</h1>

            {/* Filters */}
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                <input
                    type="text"
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    placeholder="Search by title, description, or category..."
                    style={{ flex: 1, minWidth: '200px', padding: '0.5rem', borderRadius: '8px', border: '1px solid #ccc' }}
                />
                <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid #ccc' }}>
                    <option value="">All Statuses</option>
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                    <option value="filled">Filled</option>
                    <option value="deleted">Deleted</option>
                </select>
                <button onClick={fetchJobs} style={{ padding: '0.5rem 1rem', background: '#2d5016', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>Search</button>
            </div>

            {/* Jobs Table */}
            {loading ? (
                <p>Loading...</p>
            ) : (
                <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                        <thead>
                            <tr style={{ background: '#f5f5f5', textAlign: 'left' }}>
                                <th style={{ padding: '0.7rem', borderBottom: '2px solid #e0e0e0' }}>Title</th>
                                <th style={{ padding: '0.7rem', borderBottom: '2px solid #e0e0e0' }}>Categories</th>
                                <th style={{ padding: '0.7rem', borderBottom: '2px solid #e0e0e0' }}>Location</th>
                                <th style={{ padding: '0.7rem', borderBottom: '2px solid #e0e0e0' }}>Salary</th>
                                <th style={{ padding: '0.7rem', borderBottom: '2px solid #e0e0e0' }}>Posted By</th>
                                <th style={{ padding: '0.7rem', borderBottom: '2px solid #e0e0e0' }}>Status</th>
                                <th style={{ padding: '0.7rem', borderBottom: '2px solid #e0e0e0' }}>Applicants</th>
                                <th style={{ padding: '0.7rem', borderBottom: '2px solid #e0e0e0' }}>Date</th>
                                <th style={{ padding: '0.7rem', borderBottom: '2px solid #e0e0e0' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {jobs.map((job) => (
                                <tr key={job._id} style={{ borderBottom: '1px solid #eee' }}>
                                    <td style={{ padding: '0.6rem 0.7rem', fontWeight: '500' }}>{job.title}</td>
                                    <td style={{ padding: '0.6rem 0.7rem' }}>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.2rem' }}>
                                            {job.category.map((cat, i) => (
                                                <span key={i} style={{ background: '#f3e5f5', color: '#7b1fa2', padding: '0.1rem 0.4rem', borderRadius: '8px', fontSize: '0.7rem' }}>{cat}</span>
                                            ))}
                                        </div>
                                    </td>
                                    <td style={{ padding: '0.6rem 0.7rem' }}>
                                        {job.location ? [job.location.city, job.location.district].filter(Boolean).join(', ') || '-' : '-'}
                                    </td>
                                    <td style={{ padding: '0.6rem 0.7rem' }}>{formatSalary(job.salary)}</td>
                                    <td style={{ padding: '0.6rem 0.7rem' }}>{job.postedBy?.name || 'Unknown'}</td>
                                    <td style={{ padding: '0.6rem 0.7rem' }}>{getStatusBadge(job.status, job.deletedBy, job.postedBy?._id)}</td>
                                    <td style={{ padding: '0.6rem 0.7rem' }}>{job.applicants?.length || 0}</td>
                                    <td style={{ padding: '0.6rem 0.7rem', fontSize: '0.8rem' }}>{new Date(job.createdAt).toLocaleDateString()}</td>
                                    <td style={{ padding: '0.6rem 0.7rem' }}>
                                        <button onClick={() => openJobDetail(job)} style={{ padding: '0.3rem 0.6rem', background: '#e3f2fd', color: '#1565c0', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '600' }}>View</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '1rem' }}>
                    <button disabled={page <= 1} onClick={() => setPage(page - 1)} style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', border: '1px solid #ccc', cursor: page <= 1 ? 'default' : 'pointer', background: 'white' }}>Previous</button>
                    <span style={{ padding: '0.4rem 0.8rem', fontSize: '0.9rem' }}>Page {page} / {totalPages}</span>
                    <button disabled={page >= totalPages} onClick={() => setPage(page + 1)} style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', border: '1px solid #ccc', cursor: page >= totalPages ? 'default' : 'pointer', background: 'white' }}>Next</button>
                </div>
            )}

            {/* Job Detail Modal */}
            {selectedJob && (
                <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', paddingTop: '3rem', overflow: 'auto' }} onClick={() => setSelectedJob(null)}>
                    <div style={{ background: 'white', borderRadius: '16px', width: '100%', maxWidth: '700px', maxHeight: '85vh', overflow: 'auto', boxShadow: '0 8px 32px rgba(0,0,0,0.2)', marginBottom: '2rem' }} onClick={(e) => e.stopPropagation()}>
                        <div style={{ padding: '1.2rem 1.5rem', borderBottom: '1px solid #e0e0e0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, background: 'white', zIndex: 1 }}>
                            <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{selectedJob.title}</h2>
                            <button onClick={() => setSelectedJob(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.5rem', color: '#666' }}>×</button>
                        </div>
                        <div style={{ padding: '1.5rem' }}>
                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                                {getStatusBadge(selectedJob.status, selectedJob.deletedBy, selectedJob.postedBy?._id)}
                                <span style={{ fontSize: '0.85rem', color: '#666' }}>by {selectedJob.postedBy?.name} ({selectedJob.postedBy?.email})</span>
                            </div>

                            {/* Categories */}
                            <div style={{ marginBottom: '0.8rem' }}>
                                <strong style={{ fontSize: '0.85rem' }}>Categories:</strong>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: '0.2rem' }}>
                                    {selectedJob.category.map((cat, i) => (
                                        <span key={i} style={{ background: '#f3e5f5', color: '#7b1fa2', padding: '0.15rem 0.5rem', borderRadius: '12px', fontSize: '0.75rem' }}>{cat}</span>
                                    ))}
                                </div>
                            </div>

                            <p style={{ marginBottom: '0.8rem' }}><strong>Location:</strong> {selectedJob.location ? [selectedJob.location.city, selectedJob.location.district].filter(Boolean).join(', ') || 'N/A' : 'N/A'}</p>
                            <p style={{ marginBottom: '0.8rem' }}><strong>Salary:</strong> {formatSalary(selectedJob.salary)}</p>
                            {selectedJob.deadline && <p style={{ marginBottom: '0.8rem' }}><strong>Deadline:</strong> {new Date(selectedJob.deadline).toLocaleDateString()}</p>}
                            <p style={{ marginBottom: '1rem', lineHeight: '1.6' }}><strong>Description:</strong><br />{selectedJob.description}</p>

                            {/* Admin Actions */}
                            {selectedJob.status !== 'deleted' && (
                                <div style={{ marginBottom: '1.5rem', display: 'flex', gap: '0.5rem' }}>
                                    <button onClick={() => handleModerate('delete')} style={{ padding: '0.5rem 1rem', background: '#c62828', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' }}>🗑️ Delete Job</button>
                                </div>
                            )}
                            {selectedJob.status === 'deleted' && (
                                <div style={{ padding: '0.8rem', background: '#ffebee', borderRadius: '8px', color: '#c62828', marginBottom: '1rem', fontWeight: '500', fontSize: '0.9rem' }}>
                                    This job has been deleted by admin
                                </div>
                            )}

                            {/* Applications */}
                            <h3 style={{ fontSize: '1.1rem', fontWeight: '700', marginBottom: '0.8rem', borderTop: '1px solid #e0e0e0', paddingTop: '1rem' }}>Applications ({applications.length})</h3>
                            {loadingApps ? (
                                <p>Loading applications...</p>
                            ) : applications.length === 0 ? (
                                <p style={{ color: '#999' }}>No applications</p>
                            ) : (
                                applications.map((app) => (
                                    <div key={app._id} style={{ padding: '0.8rem', background: '#f9f9f9', borderRadius: '8px', marginBottom: '0.5rem', border: '1px solid #eee' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                                            <strong>{app.applicant?.name || 'Unknown'}</strong>
                                            {getStatusBadge(app.status)}
                                        </div>
                                        <p style={{ margin: 0, fontSize: '0.85rem', color: '#666' }}>{app.applicant?.email}</p>
                                        {app.documents && app.documents.length > 0 && (
                                            <div style={{ marginTop: '0.3rem' }}>
                                                {app.documents.map((doc, i) => (
                                                    <a key={i} href={`${API_BASE}/uploads/${doc}`} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', padding: '0.2rem 0.5rem', background: '#e3f2fd', color: '#1565c0', borderRadius: '6px', fontSize: '0.75rem', textDecoration: 'none', marginRight: '0.3rem' }}>📎 {doc.split('/').pop()}</a>
                                                ))}
                                            </div>
                                        )}
                                        {app.customFieldAnswers && app.customFieldAnswers.length > 0 && (
                                            <div style={{ marginTop: '0.3rem', fontSize: '0.85rem' }}>
                                                {app.customFieldAnswers.map((a, i) => (
                                                    <div key={i}>
                                                        <strong>{a.fieldLabel}:</strong>{' '}
                                                        {a.fieldType === 'file' ? (
                                                            <a href={`${API_BASE}/uploads/${a.value}`} target="_blank" rel="noopener noreferrer" style={{ color: '#1565c0' }}>📎 {a.value.split('/').pop() || a.value}</a>
                                                        ) : (
                                                            a.value || 'N/A'
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                        {app.appointmentDate && <p style={{ margin: '0.3rem 0 0 0', fontSize: '0.85rem', color: '#2e7d32' }}>Appointment: {new Date(app.appointmentDate).toLocaleString()}</p>}
                                        <p style={{ margin: '0.3rem 0 0 0', fontSize: '0.75rem', color: '#999' }}>Applied: {new Date(app.createdAt).toLocaleDateString()}</p>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminJobsPage;

import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';

interface JobWithDetails {
    _id: string;
    title: string;
    description: string;
    category: string;
    location?: { city?: string; district?: string };
    salary?: { min?: number; max?: number; currency?: string };
    status: 'open' | 'closed' | 'filled';
    deadline?: string;
    applicationCount: number;
    isExpired: boolean;
    createdAt: string;
}

const MyJobs: React.FC = () => {
    const [jobs, setJobs] = useState<JobWithDetails[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        category: 'farm-worker',
        city: '',
        district: '',
        salaryMin: '',
        salaryMax: '',
        deadline: '',
        requirements: [] as string[],
    });
    const [requirementInput, setRequirementInput] = useState('');
    const [saving, setSaving] = useState(false);
    const { user } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        fetchMyJobs();
    }, []);

    const fetchMyJobs = async () => {
        try {
            const response = await api.get('/jobs/my-jobs');
            if (response.data.success) {
                setJobs(response.data.data);
            }
        } catch (error) {
            console.error('Error fetching jobs:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const jobData = {
                title: formData.title,
                description: formData.description,
                category: formData.category,
                location: {
                    city: formData.city,
                    district: formData.district,
                },
                salary: {
                    min: formData.salaryMin ? parseInt(formData.salaryMin) : undefined,
                    max: formData.salaryMax ? parseInt(formData.salaryMax) : undefined,
                    currency: 'NPR',
                },
                deadline: formData.deadline || undefined,
                requirements: formData.requirements,
            };
            await api.post('/jobs', jobData);
            setShowCreateForm(false);
            setFormData({
                title: '', description: '', category: 'farm-worker', city: '', district: '',
                salaryMin: '', salaryMax: '', deadline: '', requirements: [],
            });
            fetchMyJobs();
        } catch (error: any) {
            alert(error.response?.data?.message || 'Failed to create job');
        } finally {
            setSaving(false);
        }
    };

    const handleStatusChange = async (jobId: string, newStatus: string) => {
        try {
            await api.put(`/jobs/${jobId}`, { status: newStatus });
            fetchMyJobs();
        } catch (error) {
            alert('Failed to update job status');
        }
    };

    const handleDelete = async (jobId: string) => {
        if (!window.confirm('Delete this job?')) return;
        try {
            await api.delete(`/jobs/${jobId}`);
            fetchMyJobs();
        } catch (error) {
            alert('Failed to delete job');
        }
    };

    const addRequirement = () => {
        if (requirementInput.trim() && !formData.requirements.includes(requirementInput.trim())) {
            setFormData({ ...formData, requirements: [...formData.requirements, requirementInput.trim()] });
            setRequirementInput('');
        }
    };

    const getStatusBadge = (job: JobWithDetails) => {
        if (job.isExpired) {
            return <span className="px-3 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">Expired</span>;
        }
        switch (job.status) {
            case 'open': return <span className="px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">Open</span>;
            case 'closed': return <span className="px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">Closed</span>;
            case 'filled': return <span className="px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">Filled</span>;
            default: return null;
        }
    };

    if (loading) return <div className="text-center py-16 text-gray-600">Loading...</div>;

    return (
        <div className="p-8">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-[#2d5016] text-3xl font-bold mb-2">My Jobs</h1>
                    <p className="text-gray-600">Manage your job postings</p>
                </div>
                <button
                    onClick={() => setShowCreateForm(true)}
                    className="bg-[#2d5016] text-white px-6 py-3 rounded hover:bg-[#4a7c2a]"
                >
                    + Create Job
                </button>
            </div>

            {/* Create Modal */}
            {showCreateForm && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
                        <h2 className="text-2xl font-bold mb-4">Create Job Post</h2>
                        <form onSubmit={handleSubmit}>
                            <div className="mb-4">
                                <label className="block text-gray-700 font-medium mb-2">Title *</label>
                                <input type="text" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 rounded" required />
                            </div>
                            <div className="mb-4">
                                <label className="block text-gray-700 font-medium mb-2">Description *</label>
                                <textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 rounded" rows={4} required />
                            </div>
                            <div className="grid grid-cols-2 gap-4 mb-4">
                                <div>
                                    <label className="block text-gray-700 font-medium mb-2">Category</label>
                                    <select value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 rounded">
                                        <option value="farm-worker">Farm Worker</option>
                                        <option value="manager">Manager</option>
                                        <option value="technician">Technician</option>
                                        <option value="other">Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-gray-700 font-medium mb-2">Deadline</label>
                                    <input type="date" value={formData.deadline} onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 rounded" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4 mb-4">
                                <div>
                                    <label className="block text-gray-700 font-medium mb-2">City</label>
                                    <input type="text" value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 rounded" />
                                </div>
                                <div>
                                    <label className="block text-gray-700 font-medium mb-2">District</label>
                                    <input type="text" value={formData.district} onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 rounded" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4 mb-4">
                                <div>
                                    <label className="block text-gray-700 font-medium mb-2">Min Salary (NPR)</label>
                                    <input type="number" value={formData.salaryMin} onChange={(e) => setFormData({ ...formData, salaryMin: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 rounded" />
                                </div>
                                <div>
                                    <label className="block text-gray-700 font-medium mb-2">Max Salary (NPR)</label>
                                    <input type="number" value={formData.salaryMax} onChange={(e) => setFormData({ ...formData, salaryMax: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 rounded" />
                                </div>
                            </div>
                            <div className="mb-4">
                                <label className="block text-gray-700 font-medium mb-2">Requirements</label>
                                <div className="flex gap-2 mb-2">
                                    <input type="text" value={requirementInput} onChange={(e) => setRequirementInput(e.target.value)}
                                        onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addRequirement())}
                                        placeholder="Add requirement" className="flex-1 px-4 py-2 border border-gray-300 rounded" />
                                    <button type="button" onClick={addRequirement} className="bg-[#2d5016] text-white px-4 py-2 rounded">Add</button>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {formData.requirements.map((req, i) => (
                                        <span key={i} className="bg-green-100 text-green-800 px-3 py-1 rounded text-sm flex items-center gap-2">
                                            {req}
                                            <button type="button" onClick={() => setFormData({ ...formData, requirements: formData.requirements.filter((_, idx) => idx !== i) })} className="hover:text-red-600">×</button>
                                        </span>
                                    ))}
                                </div>
                            </div>
                            <div className="flex gap-4 justify-end">
                                <button type="button" onClick={() => setShowCreateForm(false)} className="bg-gray-300 text-gray-700 px-6 py-2 rounded">Cancel</button>
                                <button type="submit" disabled={saving} className="bg-[#2d5016] text-white px-6 py-2 rounded disabled:opacity-50">{saving ? 'Saving...' : 'Create Job'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Jobs List */}
            {jobs.length === 0 ? (
                <div className="bg-white rounded-lg shadow-md p-8 text-center">
                    <h3 className="text-xl font-semibold text-gray-700 mb-2">No Jobs Yet</h3>
                    <p className="text-gray-500 mb-4">Create your first job post to start receiving applications.</p>
                    <button onClick={() => setShowCreateForm(true)} className="bg-[#2d5016] text-white px-6 py-2 rounded">Create Job</button>
                </div>
            ) : (
                <div className="space-y-6">
                    {jobs.map((job) => (
                        <div key={job._id} className="bg-white rounded-lg shadow-md overflow-hidden">
                            <div className="p-6 border-b border-gray-100">
                                <div className="flex justify-between items-start">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-3 mb-2">
                                            <h3 className="text-xl font-bold text-[#2d5016]">{job.title}</h3>
                                            {getStatusBadge(job)}
                                        </div>
                                        <p className="text-gray-600 text-sm mb-2">{job.description.substring(0, 150)}...</p>
                                        <div className="flex items-center gap-4 text-sm text-gray-500">
                                            <span>📍 {job.location?.city || job.location?.district || 'Not specified'}</span>
                                            {job.salary?.min && <span>💰 NPR {job.salary.min.toLocaleString()} - {job.salary.max?.toLocaleString()}</span>}
                                            {job.deadline && <span>📅 Deadline: {new Date(job.deadline).toLocaleDateString()}</span>}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {!job.isExpired && job.status === 'open' && (
                                            <button onClick={() => handleStatusChange(job._id, 'closed')}
                                                className="px-4 py-2 rounded text-sm font-medium bg-yellow-100 text-yellow-800 hover:bg-yellow-200">Close</button>
                                        )}
                                        {job.status === 'closed' && (
                                            <button onClick={() => handleStatusChange(job._id, 'open')}
                                                className="px-4 py-2 rounded text-sm font-medium bg-green-100 text-green-800 hover:bg-green-200">Reopen</button>
                                        )}
                                        <button onClick={() => handleDelete(job._id)} className="bg-red-500 text-white px-4 py-2 rounded text-sm hover:bg-red-600">Delete</button>
                                    </div>
                                </div>
                            </div>
                            <div className="p-6 bg-gray-50">
                                <div className="flex justify-between items-center">
                                    <h4 className="font-semibold text-gray-700">Applications ({job.applicationCount})</h4>
                                    {job.applicationCount > 0 && (
                                        <Link to={`/job-portal/job/${job._id}/applications`} className="text-[#2d5016] hover:underline font-medium">
                                            View Applicants →
                                        </Link>
                                    )}
                                </div>
                                {job.applicationCount === 0 && (
                                    <p className="text-gray-500 text-sm mt-2">No applications yet</p>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default MyJobs;

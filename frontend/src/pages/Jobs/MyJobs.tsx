import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';

import { CustomField } from '../../types';
import { confirmDialog } from '@/lib/confirm-dialog';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';

interface JobWithDetails {
    _id: string;
    title: string;
    description: string;
    category: string[];
    location?: { city?: string; district?: string };
    salary?: { type: 'negotiable' | 'amount' | 'both'; amount?: number; currency?: string };
    requirements?: string[];
    customFields?: CustomField[];
    status: 'open' | 'closed' | 'filled' | 'deleted';
    deletedBy?: { _id: string; name: string };
    deadline?: string;
    applicationCount: number;
    isExpired: boolean;
    createdAt: string;
}

const formatSalary = (salary?: JobWithDetails['salary']) => {
    if (!salary || !salary.type) return 'Not specified';
    if (salary.type === 'negotiable') return 'Negotiable';
    const formatted = salary.amount ? `${salary.currency || 'NPR'} ${salary.amount.toLocaleString()}` : '';
    if (salary.type === 'amount') return formatted;
    if (salary.type === 'both') return `${formatted} (Negotiable)`;
    return 'Not specified';
};

const MyJobs: React.FC = () => {
    const { user } = useAuth();
    const [jobs, setJobs] = useState<JobWithDetails[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        city: '',
        district: '',
        salaryType: 'negotiable' as 'negotiable' | 'amount' | 'both',
        salaryAmount: '',
        salaryCurrency: 'NPR',
        deadline: '',
    });
    const [categories, setCategories] = useState<string[]>([]);
    const [categoryInput, setCategoryInput] = useState('');
    const [requirements, setRequirements] = useState<string[]>([]);
    const [requirementInput, setRequirementInput] = useState('');
    const [customFields, setCustomFields] = useState<CustomField[]>([]);
    const [saving, setSaving] = useState(false);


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
        if (categories.length === 0) {
            showErrorToast('Please add at least one category.');
            return;
        }
        setSaving(true);
        try {
            const salary: any = { type: formData.salaryType, currency: formData.salaryCurrency };
            if (formData.salaryType === 'amount' || formData.salaryType === 'both') {
                salary.amount = Number(formData.salaryAmount);
            }

            await api.post('/jobs', {
                title: formData.title,
                description: formData.description,
                category: categories,
                location: { city: formData.city, district: formData.district },
                salary,
                requirements,
                customFields: customFields.filter(f => f.label.trim() !== ''),
                deadline: formData.deadline || undefined,
            });
            setShowCreateForm(false);
            resetForm();
            fetchMyJobs();
            showSuccessToast('Job posted successfully.');
        } catch (error: any) {
            showErrorToast(error.response?.data?.message || 'Failed to create job.');
        } finally {
            setSaving(false);
        }
    };

    const resetForm = () => {
        setFormData({ title: '', description: '', city: '', district: '', salaryType: 'negotiable', salaryAmount: '', salaryCurrency: 'NPR', deadline: '' });
        setCategories([]);
        setCategoryInput('');
        setRequirements([]);
        setRequirementInput('');
        setCustomFields([]);
    };

    const handleStatusChange = async (jobId: string, newStatus: string) => {
        try {
            await api.put(`/jobs/${jobId}`, { status: newStatus });
            fetchMyJobs();
            showSuccessToast(`Job status updated to ${newStatus}.`);
        } catch (error: any) {
            showErrorToast(error.response?.data?.message || 'Failed to update status.');
        }
    };

    const handleDelete = async (jobId: string) => {
        if (!(await confirmDialog({
            title: 'Delete this job?',
            description: 'The job posting will be removed from the portal.',
            confirmLabel: 'Delete job',
            variant: 'destructive',
        }))) return;
        try {
            await api.delete(`/jobs/${jobId}`);
            fetchMyJobs();
            showSuccessToast('Job deleted successfully.');
        } catch (error: any) {
            showErrorToast(error.response?.data?.message || 'Failed to delete job.');
        }
    };

    // Category helpers
    const addCategory = () => {
        const trimmed = categoryInput.trim();
        if (trimmed && !categories.includes(trimmed)) {
            setCategories([...categories, trimmed]);
            setCategoryInput('');
        }
    };

    const addRequirement = () => {
        const trimmed = requirementInput.trim();
        if (trimmed && !requirements.includes(trimmed)) {
            setRequirements([...requirements, trimmed]);
            setRequirementInput('');
        }
    };

    // Custom field helpers
    const addCustomField = () => {
        setCustomFields([...customFields, { label: '', type: 'text', required: false }]);
    };

    const updateCustomField = (index: number, field: Partial<CustomField>) => {
        const updated = [...customFields];
        updated[index] = { ...updated[index], ...field };
        setCustomFields(updated);
    };

    const getStatusBadge = (job: JobWithDetails) => {
        if (job.status === 'deleted') {
            const isSelfDeleted = job.deletedBy?._id === user?._id;
            const deleterLabel = isSelfDeleted ? (job.deletedBy?.name || 'You') : 'Admin';
            return <span style={{ background: '#ffebee', color: '#c62828', padding: '0.2rem 0.6rem', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '600' }}>Deleted by {deleterLabel}</span>;
        }
        if (job.isExpired && job.status === 'open') {
            return <span style={{ background: '#fff3e0', color: '#e65100', padding: '0.2rem 0.6rem', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '600' }}>Expired</span>;
        }
        const colors: Record<string, { bg: string; text: string }> = {
            open: { bg: '#e8f5e9', text: '#2e7d32' },
            closed: { bg: '#ffebee', text: '#c62828' },
            filled: { bg: '#e3f2fd', text: '#1565c0' },
        };
        const c = colors[job.status] || { bg: '#f5f5f5', text: '#666' };
        return <span style={{ background: c.bg, color: c.text, padding: '0.2rem 0.6rem', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '600' }}>{job.status}</span>;
    };

    if (loading) return <div className="text-center py-16 text-gray-600">Loading...</div>;

    return (
        <div className="p-8">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h1 className="text-[#2d5016] text-3xl font-bold">My Jobs</h1>
                <button onClick={() => setShowCreateForm(!showCreateForm)} style={{ padding: '0.6rem 1.2rem', background: showCreateForm ? '#c62828' : '#2e7d32', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' }}>
                    {showCreateForm ? 'Cancel' : '+ Create Job'}
                </button>
            </div>

            {/* Create Job Form */}
            {showCreateForm && (
                <div style={{ background: 'white', padding: '1.5rem', borderRadius: '12px', marginBottom: '1.5rem', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
                    <h2 style={{ marginBottom: '1rem', fontSize: '1.3rem', fontWeight: '700' }}>Create New Job</h2>
                    <form onSubmit={handleSubmit}>
                        {/* Title */}
                        <div style={{ marginBottom: '1rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.3rem', fontWeight: '600' }}>Title *</label>
                            <input type="text" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} required style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #ccc' }} />
                        </div>
                        {/* Description */}
                        <div style={{ marginBottom: '1rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.3rem', fontWeight: '600' }}>Description *</label>
                            <textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} required rows={4} style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #ccc', resize: 'vertical' }} />
                        </div>
                        {/* Categories */}
                        <div style={{ marginBottom: '1rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.3rem', fontWeight: '600' }}>Categories *</label>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginBottom: '0.3rem' }}>
                                {categories.map((cat, i) => (
                                    <span key={i} style={{ background: '#e8f5e9', color: '#2e7d32', padding: '0.2rem 0.5rem', borderRadius: '16px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                        {cat} <button type="button" onClick={() => setCategories(categories.filter((_, ci) => ci !== i))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#c62828', fontWeight: 'bold' }}>×</button>
                                    </span>
                                ))}
                            </div>
                            <div style={{ display: 'flex', gap: '0.3rem' }}>
                                <input type="text" value={categoryInput} onChange={(e) => setCategoryInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCategory(); } }} placeholder="Add category..." style={{ flex: 1, padding: '0.5rem', borderRadius: '8px', border: '1px solid #ccc' }} />
                                <button type="button" onClick={addCategory} style={{ padding: '0.5rem 1rem', background: '#2e7d32', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>Add</button>
                            </div>
                        </div>
                        {/* Location */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '1rem' }}>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.3rem', fontWeight: '600' }}>City</label>
                                <input type="text" value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #ccc' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '0.3rem', fontWeight: '600' }}>District</label>
                                <input type="text" value={formData.district} onChange={(e) => setFormData({ ...formData, district: e.target.value })} style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #ccc' }} />
                            </div>
                        </div>
                        {/* Salary */}
                        <div style={{ marginBottom: '1rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.3rem', fontWeight: '600' }}>Salary</label>
                            <select value={formData.salaryType} onChange={(e) => setFormData({ ...formData, salaryType: e.target.value as any })} style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #ccc', marginBottom: '0.3rem' }}>
                                <option value="negotiable">Negotiable</option>
                                <option value="amount">Amount</option>
                                <option value="both">Both (Amount + Negotiable)</option>
                            </select>
                            {(formData.salaryType === 'amount' || formData.salaryType === 'both') && (
                                <input type="number" value={formData.salaryAmount} onChange={(e) => setFormData({ ...formData, salaryAmount: e.target.value })} placeholder="Enter amount" style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #ccc', marginTop: '0.3rem' }} />
                            )}
                        </div>
                        {/* Requirements */}
                        <div style={{ marginBottom: '1rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.3rem', fontWeight: '600' }}>Requirements</label>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginBottom: '0.3rem' }}>
                                {requirements.map((r, i) => (
                                    <span key={i} style={{ background: '#e3f2fd', color: '#1565c0', padding: '0.2rem 0.5rem', borderRadius: '16px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                        {r} <button type="button" onClick={() => setRequirements(requirements.filter((_, ri) => ri !== i))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#c62828', fontWeight: 'bold' }}>×</button>
                                    </span>
                                ))}
                            </div>
                            <div style={{ display: 'flex', gap: '0.3rem' }}>
                                <input type="text" value={requirementInput} onChange={(e) => setRequirementInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addRequirement(); } }} placeholder="Add requirement..." style={{ flex: 1, padding: '0.5rem', borderRadius: '8px', border: '1px solid #ccc' }} />
                                <button type="button" onClick={addRequirement} style={{ padding: '0.5rem 1rem', background: '#1565c0', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer' }}>Add</button>
                            </div>
                        </div>
                        {/* Deadline */}
                        <div style={{ marginBottom: '1rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.3rem', fontWeight: '600' }}>Deadline</label>
                            <input type="date" value={formData.deadline} onChange={(e) => setFormData({ ...formData, deadline: e.target.value })} style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', border: '1px solid #ccc' }} />
                        </div>
                        {/* Custom Fields */}
                        <div style={{ marginBottom: '1rem' }}>
                            <label style={{ display: 'block', marginBottom: '0.3rem', fontWeight: '600' }}>Custom Application Fields</label>
                            <p style={{ color: '#666', fontSize: '0.8rem', marginBottom: '0.3rem' }}>Custom fields applicants must fill when applying</p>
                            {customFields.map((field, i) => (
                                <div key={i} style={{ background: '#f9f9f9', padding: '0.8rem', borderRadius: '8px', marginBottom: '0.3rem', border: '1px solid #e0e0e0' }}>
                                    <div style={{ display: 'flex', gap: '0.3rem', marginBottom: '0.3rem' }}>
                                        <input type="text" value={field.label} onChange={(e) => updateCustomField(i, { label: e.target.value })} placeholder="Field label" style={{ flex: 2, padding: '0.4rem', borderRadius: '6px', border: '1px solid #ccc', fontSize: '0.9rem' }} />
                                        <select value={field.type} onChange={(e) => updateCustomField(i, { type: e.target.value as CustomField['type'] })} style={{ flex: 1, padding: '0.4rem', borderRadius: '6px', border: '1px solid #ccc', fontSize: '0.9rem' }}>
                                            <option value="text">Text</option>
                                            <option value="textarea">Long Text</option>
                                            <option value="number">Number</option>
                                            <option value="date">Date</option>
                                            <option value="file">File</option>
                                            <option value="dropdown">Dropdown</option>
                                        </select>
                                        <button type="button" onClick={() => setCustomFields(customFields.filter((_, ci) => ci !== i))} style={{ background: '#ef5350', color: 'white', border: 'none', borderRadius: '6px', padding: '0.3rem 0.6rem', cursor: 'pointer', fontSize: '0.8rem' }}>✕</button>
                                    </div>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem', cursor: 'pointer' }}>
                                        <input type="checkbox" checked={field.required} onChange={(e) => updateCustomField(i, { required: e.target.checked })} />Required
                                    </label>
                                    {field.type === 'dropdown' && (
                                        <div style={{ marginTop: '0.3rem' }}>
                                            {(field.options || []).map((opt, oi) => (
                                                <div key={oi} style={{ display: 'flex', gap: '0.2rem', marginBottom: '0.2rem' }}>
                                                    <input type="text" value={opt} onChange={(e) => { const opts = [...(field.options || [])]; opts[oi] = e.target.value; updateCustomField(i, { options: opts }); }} placeholder={`Option ${oi + 1}`} style={{ flex: 1, padding: '0.3rem', borderRadius: '4px', border: '1px solid #ccc', fontSize: '0.8rem' }} />
                                                    <button type="button" onClick={() => { const opts = (field.options || []).filter((_, c) => c !== oi); updateCustomField(i, { options: opts }); }} style={{ background: 'none', border: 'none', color: '#c62828', cursor: 'pointer' }}>×</button>
                                                </div>
                                            ))}
                                            <button type="button" onClick={() => updateCustomField(i, { options: [...(field.options || []), ''] })} style={{ background: '#e8eaf6', color: '#283593', border: 'none', borderRadius: '4px', padding: '0.2rem 0.5rem', cursor: 'pointer', fontSize: '0.75rem' }}>+ Option</button>
                                        </div>
                                    )}
                                </div>
                            ))}
                            <button type="button" onClick={addCustomField} style={{ background: '#fff3e0', color: '#e65100', border: '1px dashed #e65100', borderRadius: '8px', padding: '0.4rem 0.8rem', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}>+ Add Custom Field</button>
                        </div>
                        <button type="submit" disabled={saving} style={{ width: '100%', padding: '0.7rem', borderRadius: '8px', background: saving ? '#aaa' : '#2e7d32', color: 'white', border: 'none', cursor: saving ? 'default' : 'pointer', fontWeight: '700', fontSize: '1rem' }}>
                            {saving ? 'Creating...' : 'Create Job'}
                        </button>
                    </form>
                </div>
            )}

            {/* Jobs List */}
            {jobs.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem', color: '#999' }}>No jobs posted yet.</div>
            ) : (
                <div style={{ display: 'grid', gap: '1rem' }}>
                    {jobs.map((job) => (
                        <div key={job._id} style={{ background: 'white', borderRadius: '12px', padding: '1.2rem 1.5rem', border: '1px solid #e0e0e0', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <div style={{ flex: 1 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                                        <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '600' }}>{job.title}</h3>
                                        {getStatusBadge(job)}
                                    </div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', margin: '0.3rem 0' }}>
                                        {job.category.map((cat, i) => (
                                            <span key={i} style={{ background: '#f3e5f5', color: '#7b1fa2', padding: '0.15rem 0.5rem', borderRadius: '12px', fontSize: '0.7rem', fontWeight: '500' }}>{cat}</span>
                                        ))}
                                    </div>
                                    <div style={{ display: 'flex', gap: '1rem', fontSize: '0.85rem', color: '#666', marginTop: '0.3rem' }}>
                                        {job.location && (job.location.city || job.location.district) && (
                                            <span>📍 {[job.location.city, job.location.district].filter(Boolean).join(', ')}</span>
                                        )}
                                        <span>💰 {formatSalary(job.salary)}</span>
                                        <span>📋 {job.applicationCount} applications</span>
                                        {job.deadline && <span>📅 {new Date(job.deadline).toLocaleDateString()}</span>}
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: '0.4rem', marginLeft: '1rem', flexShrink: 0 }}>
                                    {job.status !== 'deleted' && (
                                        <Link to={`/job-portal/job/${job._id}/applications`} style={{ padding: '0.4rem 0.8rem', background: '#e3f2fd', color: '#1565c0', borderRadius: '8px', textDecoration: 'none', fontSize: '0.8rem', fontWeight: '600' }}>Applications</Link>
                                    )}
                                    {job.status === 'open' && (
                                        <button onClick={() => handleStatusChange(job._id, 'closed')} style={{ padding: '0.4rem 0.8rem', background: '#fff3e0', color: '#e65100', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '600' }}>Close</button>
                                    )}
                                    {job.status === 'closed' && (
                                        <button onClick={() => handleStatusChange(job._id, 'open')} style={{ padding: '0.4rem 0.8rem', background: '#e8f5e9', color: '#2e7d32', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '600' }}>Reopen</button>
                                    )}
                                    {job.status !== 'deleted' && (
                                        <button onClick={() => handleDelete(job._id)} style={{ padding: '0.4rem 0.8rem', background: '#ffebee', color: '#c62828', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '600' }}>Delete</button>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default MyJobs;

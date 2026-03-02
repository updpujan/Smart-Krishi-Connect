import React, { useState, useEffect } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import { Job, CustomField } from '../../types';
import ReportButton from '../../components/Report/ReportButton';

const formatSalary = (salary?: Job['salary']) => {
  if (!salary || !salary.type) return 'Not specified';
  if (salary.type === 'negotiable') return 'Negotiable';
  const formatted = salary.amount ? `${salary.currency || 'NPR'} ${salary.amount.toLocaleString()}` : '';
  if (salary.type === 'amount') return formatted;
  if (salary.type === 'both') return `${formatted} (Negotiable)`;
  return 'Not specified';
};

const JobDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, isAuthenticated } = useAuth();

  const location = useLocation();
  const isPortalView = location.pathname.startsWith('/job-portal');
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [hasApplied, setHasApplied] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Application form state
  const [documents, setDocuments] = useState<File[]>([]);
  const [customFieldAnswers, setCustomFieldAnswers] = useState<{ fieldLabel: string; fieldType: string; value: string }[]>([]);
  const [customFieldFiles, setCustomFieldFiles] = useState<{ [key: number]: File | null }>({});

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
          setHasApplied(jobData.applicants.includes(user._id));
        }
        // Initialize custom field answers
        if (jobData.customFields && jobData.customFields.length > 0) {
          setCustomFieldAnswers(
            jobData.customFields.map((f: CustomField) => ({
              fieldLabel: f.label,
              fieldType: f.type,
              value: '',
            }))
          );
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
    setSubmitting(true);

    try {
      const formData = new FormData();

      // Add document files
      documents.forEach((file) => {
        formData.append('documents', file);
      });

      // Add custom field file uploads as documents too
      Object.values(customFieldFiles).forEach((file) => {
        if (file) formData.append('documents', file);
      });

      // Build answers - for file types, put the file name as value
      const answers = customFieldAnswers.map((answer, i) => {
        if (answer.fieldType === 'file' && customFieldFiles[i]) {
          return { ...answer, value: customFieldFiles[i]!.name };
        }
        return answer;
      });

      formData.append('customFieldAnswers', JSON.stringify(answers));

      const response = await api.post(`/jobs/${id}/apply`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (response.data.success) {
        setMessage('Application submitted successfully!');
        setShowApplyForm(false);
        setHasApplied(true);
        fetchJob();
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to submit application');
    } finally {
      setSubmitting(false);
    }
  };

  const updateCustomFieldAnswer = (index: number, value: string) => {
    const updated = [...customFieldAnswers];
    updated[index] = { ...updated[index], value };
    setCustomFieldAnswers(updated);
  };

  if (loading) return <div className="text-center py-16 text-gray-600">Loading...</div>;
  if (!job) return <div className="text-center py-16 text-gray-600">Job not found</div>;

  const isJobCreator = isAuthenticated && user && (typeof job.postedBy === 'object' ? job.postedBy._id === user._id : false);
  const isExpired = job.deadline ? new Date(job.deadline) < new Date() : false;
  const canApply = isAuthenticated && !hasApplied && !isJobCreator && job.status === 'open' && !isExpired;

  return (
    <div className="p-8 max-w-[900px] mx-auto">
      {/* Back button */}
      <Link to={isPortalView ? '/job-portal/jobs' : '/jobs'} style={{ display: 'inline-block', marginBottom: '1rem', color: '#2d5016', textDecoration: 'none', fontWeight: '600' }}>
        ← Back to Jobs
      </Link>

      {/* Success message */}
      {message && (
        <div style={{ padding: '1rem', background: '#e8f5e9', borderRadius: '8px', color: '#2e7d32', marginBottom: '1rem', fontWeight: '500' }}>
          {message}
        </div>
      )}

      {/* Job Details Card */}
      <div className="bg-white rounded-lg shadow-md p-8 mb-6">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.8rem', fontWeight: '700', marginBottom: '0.3rem', color: '#2d5016' }}>{job.title}</h1>
            <p style={{ color: '#666', margin: 0 }}>
              Posted by: {typeof job.postedBy === 'object' ? job.postedBy.name : 'Unknown'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <span className={`px-3 py-1 rounded text-xs font-medium ${job.status === 'open' ? 'bg-green-100 text-green-800' : job.status === 'closed' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'}`}>
              {job.status.charAt(0).toUpperCase() + job.status.slice(1)}
            </span>
            {hasApplied && <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded text-xs font-medium">Applied</span>}
            {isExpired && <span style={{ background: '#ffebee', color: '#c62828', padding: '0.2rem 0.6rem', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '600' }}>Expired</span>}
          </div>
        </div>

        {/* Categories */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginBottom: '1rem' }}>
          {job.category.map((cat, i) => (
            <span key={i} style={{ background: '#f3e5f5', color: '#7b1fa2', padding: '0.25rem 0.6rem', borderRadius: '12px', fontSize: '0.8rem', fontWeight: '500' }}>{cat}</span>
          ))}
        </div>

        {/* Info grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem', padding: '1rem', background: '#f9f9f9', borderRadius: '8px' }}>
          {job.location && (job.location.city || job.location.district) && (
            <div>
              <strong style={{ fontSize: '0.85rem', color: '#555' }}>📍 Location</strong>
              <p style={{ margin: '0.2rem 0 0 0' }}>{[job.location.city, job.location.district].filter(Boolean).join(', ')}</p>
            </div>
          )}
          <div>
            <strong style={{ fontSize: '0.85rem', color: '#555' }}>💰 Salary</strong>
            <p style={{ margin: '0.2rem 0 0 0' }}>{formatSalary(job.salary)}</p>
          </div>
          {job.deadline && (
            <div>
              <strong style={{ fontSize: '0.85rem', color: '#555' }}>📅 Deadline</strong>
              <p style={{ margin: '0.2rem 0 0 0' }}>{new Date(job.deadline).toLocaleDateString()}</p>
            </div>
          )}
          <div>
            <strong style={{ fontSize: '0.85rem', color: '#555' }}>👥 Applicants</strong>
            <p style={{ margin: '0.2rem 0 0 0' }}>{job.applicants?.length || 0}</p>
          </div>
        </div>

        {/* Description */}
        <div style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '0.5rem' }}>Description</h3>
          <p style={{ lineHeight: '1.7', color: '#444', whiteSpace: 'pre-wrap' }}>{job.description}</p>
        </div>

        {/* Requirements */}
        {job.requirements && job.requirements.length > 0 && (
          <div style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '0.5rem' }}>Requirements</h3>
            <ul style={{ paddingLeft: '1.2rem', margin: 0 }}>
              {job.requirements.map((req, i) => (
                <li key={i} style={{ marginBottom: '0.3rem', color: '#444' }}>{req}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'center', borderTop: '1px solid #e0e0e0', paddingTop: '1rem' }}>
          {canApply && (
            <button
              onClick={() => setShowApplyForm(!showApplyForm)}
              style={{ padding: '0.7rem 1.5rem', background: '#2e7d32', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '1rem' }}
            >
              {showApplyForm ? 'Cancel' : 'Apply Now'}
            </button>
          )}
          {isExpired && job.status === 'open' && (
            <p style={{ color: '#c62828', fontWeight: '600', margin: 0 }}>Applications Closed (Deadline Passed)</p>
          )}
          {isJobCreator && (
            <Link to={`${isPortalView ? '/job-portal' : ''}/job/${job._id}/applications`} style={{ padding: '0.7rem 1.5rem', background: '#1565c0', color: 'white', borderRadius: '8px', textDecoration: 'none', fontWeight: '600' }}>
              View Applications
            </Link>
          )}
          {isAuthenticated && (
            <ReportButton referenceType="job" referenceId={job._id} reportedUser={typeof job.postedBy === 'object' ? job.postedBy._id : undefined} variant="link" />
          )}
        </div>
      </div>

      {/* Application Form */}
      {showApplyForm && canApply && (
        <div className="bg-white rounded-lg shadow-md p-8">
          <h2 style={{ fontSize: '1.3rem', fontWeight: '700', marginBottom: '1rem' }}>Apply for this Job</h2>

          {error && (
            <div style={{ padding: '0.8rem', background: '#ffebee', borderRadius: '8px', color: '#c62828', marginBottom: '1rem' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleApply}>
            {/* Document Upload */}
            <div style={{ marginBottom: '1.2rem' }}>
              <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600' }}>Upload Documents (CV/Resume)</label>
              <p style={{ color: '#666', fontSize: '0.85rem', marginBottom: '0.5rem' }}>Upload your CV, resume, or other relevant documents (max 5 files, PDF/DOC/images)</p>
              <input
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  setDocuments(files.slice(0, 5));
                }}
                style={{ padding: '0.5rem', border: '1px solid #ccc', borderRadius: '8px', width: '100%' }}
              />
              {documents.length > 0 && (
                <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: '#555' }}>
                  {documents.map((f, i) => (
                    <div key={i}>📄 {f.name}</div>
                  ))}
                </div>
              )}
            </div>

            {/* Custom Fields */}
            {job.customFields && job.customFields.length > 0 && (
              <div style={{ marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: '600', marginBottom: '0.8rem' }}>Additional Information</h3>
                {job.customFields.map((field, i) => (
                  <div key={i} style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.3rem', fontWeight: '600', fontSize: '0.95rem' }}>
                      {field.label} {field.required && <span style={{ color: '#c62828' }}>*</span>}
                    </label>

                    {field.type === 'text' && (
                      <input
                        type="text"
                        value={customFieldAnswers[i]?.value || ''}
                        onChange={(e) => updateCustomFieldAnswer(i, e.target.value)}
                        required={field.required}
                        style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem' }}
                      />
                    )}

                    {field.type === 'textarea' && (
                      <textarea
                        value={customFieldAnswers[i]?.value || ''}
                        onChange={(e) => updateCustomFieldAnswer(i, e.target.value)}
                        required={field.required}
                        rows={4}
                        style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem', resize: 'vertical' }}
                      />
                    )}

                    {field.type === 'number' && (
                      <input
                        type="number"
                        value={customFieldAnswers[i]?.value || ''}
                        onChange={(e) => updateCustomFieldAnswer(i, e.target.value)}
                        required={field.required}
                        style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem' }}
                      />
                    )}

                    {field.type === 'date' && (
                      <input
                        type="date"
                        value={customFieldAnswers[i]?.value || ''}
                        onChange={(e) => updateCustomFieldAnswer(i, e.target.value)}
                        required={field.required}
                        style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem' }}
                      />
                    )}

                    {field.type === 'dropdown' && (
                      <select
                        value={customFieldAnswers[i]?.value || ''}
                        onChange={(e) => updateCustomFieldAnswer(i, e.target.value)}
                        required={field.required}
                        style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem' }}
                      >
                        <option value="">Select an option</option>
                        {field.options?.map((opt, oi) => (
                          <option key={oi} value={opt}>{opt}</option>
                        ))}
                      </select>
                    )}

                    {field.type === 'file' && (
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          setCustomFieldFiles({ ...customFieldFiles, [i]: file });
                        }}
                        required={field.required}
                        style={{ padding: '0.5rem', border: '1px solid #ccc', borderRadius: '8px', width: '100%' }}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              style={{ width: '100%', padding: '0.8rem', borderRadius: '8px', background: submitting ? '#aaa' : '#2e7d32', color: 'white', border: 'none', cursor: submitting ? 'default' : 'pointer', fontWeight: '700', fontSize: '1.05rem' }}
            >
              {submitting ? 'Submitting...' : 'Submit Application'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default JobDetail;

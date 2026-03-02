import React, { useState, useEffect } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';

import api from '../../utils/api';
import { JobApplication, Job } from '../../types';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const JobApplications: React.FC = () => {
  const { id } = useParams<{ id: string }>();

  const location = useLocation();
  const isPortalView = location.pathname.startsWith('/job-portal');
  const [job, setJob] = useState<Job | null>(null);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Review modal state
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewStatus, setReviewStatus] = useState<'approved' | 'rejected'>('approved');
  const [appointmentDate, setAppointmentDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      const [jobRes, appRes] = await Promise.all([
        api.get(`/jobs/${id}`),
        api.get(`/jobs/${id}/applications`),
      ]);
      if (jobRes.data.success) setJob(jobRes.data.data);
      if (appRes.data.success) setApplications(appRes.data.data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Error loading data');
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingId) return;
    setSubmitting(true);
    setError('');

    try {
      const body: any = { status: reviewStatus };
      if (reviewStatus === 'approved' && appointmentDate) {
        body.appointmentDate = appointmentDate;
      }
      if (notes.trim()) body.notes = notes;

      const response = await api.put(`/jobs/${id}/applications/${reviewingId}`, body);
      if (response.data.success) {
        setMessage(`Application ${reviewStatus} successfully`);
        setReviewingId(null);
        setAppointmentDate('');
        setNotes('');
        fetchData();
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Error reviewing application');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="text-center py-16 text-gray-600">Loading...</div>;

  return (
    <div className="p-8 max-w-[1000px] mx-auto">
      <Link to={isPortalView ? '/job-portal/my-jobs' : '/jobs'} style={{ display: 'inline-block', marginBottom: '1rem', color: '#2d5016', textDecoration: 'none', fontWeight: '600' }}>
        ← Back
      </Link>

      <h1 style={{ fontSize: '1.6rem', fontWeight: '700', marginBottom: '0.3rem' }}>
        Applications for: {job?.title || 'Job'}
      </h1>
      <p style={{ color: '#666', marginBottom: '1.5rem' }}>{applications.length} application(s)</p>

      {message && (
        <div style={{ padding: '0.8rem', background: '#e8f5e9', borderRadius: '8px', color: '#2e7d32', marginBottom: '1rem', fontWeight: '500' }}>
          {message}
        </div>
      )}
      {error && (
        <div style={{ padding: '0.8rem', background: '#ffebee', borderRadius: '8px', color: '#c62828', marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      {applications.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#999', background: 'white', borderRadius: '12px' }}>
          No applications yet.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '1rem' }}>
          {applications.map((app) => (
            <div key={app._id} style={{ background: 'white', borderRadius: '12px', padding: '1.2rem 1.5rem', border: '1px solid #e0e0e0', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.8rem' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '600' }}>
                    {typeof app.applicant === 'object' ? app.applicant.name : 'Unknown'}
                  </h3>
                  <p style={{ margin: '0.2rem 0 0 0', color: '#666', fontSize: '0.9rem' }}>
                    {typeof app.applicant === 'object' ? app.applicant.email : ''}
                    {typeof app.applicant === 'object' && app.applicant.phone ? ` • ${app.applicant.phone}` : ''}
                  </p>
                </div>
                <span style={{
                  padding: '0.2rem 0.6rem',
                  borderRadius: '12px',
                  fontSize: '0.75rem',
                  fontWeight: '600',
                  background: app.status === 'pending' ? '#fff3e0' : app.status === 'approved' ? '#e8f5e9' : '#ffebee',
                  color: app.status === 'pending' ? '#e65100' : app.status === 'approved' ? '#2e7d32' : '#c62828',
                }}>
                  {app.status.charAt(0).toUpperCase() + app.status.slice(1)}
                </span>
              </div>

              {/* Documents */}
              {app.documents && app.documents.length > 0 && (
                <div style={{ marginBottom: '0.8rem' }}>
                  <strong style={{ fontSize: '0.9rem', color: '#555' }}>📄 Documents:</strong>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.3rem' }}>
                    {app.documents.map((doc, i) => (
                      <a
                        key={i}
                        href={`${API_BASE}/uploads/${doc}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.3rem 0.8rem', background: '#e3f2fd', color: '#1565c0', borderRadius: '8px', fontSize: '0.8rem', textDecoration: 'none', fontWeight: '500' }}
                      >
                        📎 {doc.split('/').pop() || `Document ${i + 1}`}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Custom Field Answers */}
              {app.customFieldAnswers && app.customFieldAnswers.length > 0 && (
                <div style={{ marginBottom: '0.8rem' }}>
                  <strong style={{ fontSize: '0.9rem', color: '#555' }}>📝 Responses:</strong>
                  {app.customFieldAnswers.map((answer, i) => (
                    <div key={i} style={{ marginTop: '0.3rem', background: '#f9f9f9', padding: '0.5rem 0.8rem', borderRadius: '6px' }}>
                      <strong style={{ fontSize: '0.85rem', color: '#333' }}>{answer.fieldLabel}</strong>
                      {answer.fieldType === 'file' ? (
                        <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.9rem' }}>
                          <a href={`${API_BASE}/uploads/${answer.value}`} target="_blank" rel="noopener noreferrer" style={{ color: '#1565c0' }}>📎 {answer.originalFileName || answer.value}</a>
                        </p>
                      ) : (
                        <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.9rem', color: '#444' }}>{answer.value || 'No answer'}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Appointment date if approved */}
              {app.status === 'approved' && app.appointmentDate && (
                <p style={{ margin: '0.5rem 0', fontSize: '0.9rem', color: '#2e7d32', fontWeight: '500' }}>
                  📅 Appointment: {new Date(app.appointmentDate).toLocaleString()}
                </p>
              )}

              {/* Notes */}
              {app.notes && (
                <p style={{ margin: '0.3rem 0', fontSize: '0.9rem', color: '#555' }}>
                  📌 Notes: {app.notes}
                </p>
              )}

              {/* Applied date */}
              <p style={{ margin: '0.3rem 0 0 0', fontSize: '0.8rem', color: '#999' }}>
                Applied: {app.createdAt ? new Date(app.createdAt).toLocaleDateString() : 'Unknown'}
              </p>

              {/* Review button */}
              {app.status === 'pending' && (
                <div style={{ marginTop: '0.8rem', borderTop: '1px solid #eee', paddingTop: '0.8rem' }}>
                  <button
                    onClick={() => {
                      setReviewingId(app._id);
                      setReviewStatus('approved');
                      setAppointmentDate('');
                      setNotes('');
                    }}
                    style={{ padding: '0.5rem 1rem', background: '#2e7d32', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}
                  >
                    Review Application
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Review Modal */}
      {reviewingId && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center' }} onClick={() => setReviewingId(null)}>
          <div style={{ background: 'white', borderRadius: '16px', width: '100%', maxWidth: '450px', padding: '1.5rem', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ margin: '0 0 1rem 0', fontSize: '1.2rem' }}>Review Application</h2>
            <form onSubmit={handleReview}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.3rem', fontWeight: '600' }}>Decision</label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setReviewStatus('approved')}
                    style={{ flex: 1, padding: '0.6rem', borderRadius: '8px', border: `2px solid ${reviewStatus === 'approved' ? '#2e7d32' : '#ccc'}`, background: reviewStatus === 'approved' ? '#e8f5e9' : 'white', color: reviewStatus === 'approved' ? '#2e7d32' : '#666', cursor: 'pointer', fontWeight: '600' }}
                  >
                    ✅ Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewStatus('rejected')}
                    style={{ flex: 1, padding: '0.6rem', borderRadius: '8px', border: `2px solid ${reviewStatus === 'rejected' ? '#c62828' : '#ccc'}`, background: reviewStatus === 'rejected' ? '#ffebee' : 'white', color: reviewStatus === 'rejected' ? '#c62828' : '#666', cursor: 'pointer', fontWeight: '600' }}
                  >
                    ❌ Reject
                  </button>
                </div>
              </div>

              {reviewStatus === 'approved' && (
                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', marginBottom: '0.3rem', fontWeight: '600' }}>Appointment Date</label>
                  <input type="datetime-local" value={appointmentDate} onChange={(e) => setAppointmentDate(e.target.value)} style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem' }} />
                </div>
              )}

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.3rem', fontWeight: '600' }}>Notes (optional)</label>
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Add any notes for the applicant..." style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem', resize: 'vertical' }} />
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" onClick={() => setReviewingId(null)} style={{ flex: 1, padding: '0.7rem', borderRadius: '8px', background: '#f5f5f5', border: '1px solid #ccc', cursor: 'pointer', fontWeight: '600' }}>Cancel</button>
                <button type="submit" disabled={submitting} style={{ flex: 1, padding: '0.7rem', borderRadius: '8px', background: submitting ? '#aaa' : reviewStatus === 'approved' ? '#2e7d32' : '#c62828', color: 'white', border: 'none', cursor: submitting ? 'default' : 'pointer', fontWeight: '600' }}>
                  {submitting ? 'Submitting...' : `Confirm ${reviewStatus === 'approved' ? 'Approval' : 'Rejection'}`}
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

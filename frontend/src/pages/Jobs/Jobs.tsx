import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import { Job, JobNotification } from '../../types';
import ReportButton from '../../components/Report/ReportButton';

const formatSalary = (salary?: Job['salary']) => {
  if (!salary || !salary.type) return 'Not specified';
  if (salary.type === 'negotiable') return 'Negotiable';
  const formatted = salary.amount ? `${salary.currency || 'NPR'} ${salary.amount.toLocaleString()}` : '';
  if (salary.type === 'amount') return formatted;
  if (salary.type === 'both') return `${formatted} (Negotiable)`;
  return 'Not specified';
};

const Jobs: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Notification state
  const [notifications, setNotifications] = useState<JobNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);

  useEffect(() => {
    fetchJobs();
    if (isAuthenticated) {
      fetchNotifications();
    }
  }, [isAuthenticated]);

  const fetchJobs = async () => {
    try {
      setLoading(true);
      const params: any = {};
      if (search) params.search = search;
      const { data } = await api.get('/jobs', { params });
      setJobs(data.data);
    } catch (error) {
      console.error('Error fetching jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchNotifications = async () => {
    try {
      const { data } = await api.get('/jobs/notifications');
      setNotifications(data.data.notifications);
      setUnreadCount(data.data.unreadCount);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchJobs();
  };

  const openNotifications = async () => {
    setShowNotifications(true);
    if (unreadCount > 0) {
      try {
        await api.put('/jobs/notifications/read');
        setUnreadCount(0);
        setNotifications(notifications.map(n => ({ ...n, isRead: true })));
      } catch (error) {
        console.error('Error marking notifications read:', error);
      }
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'applied': return '📨';
      case 'approved': return '✅';
      case 'rejected': return '❌';
      default: return '🔔';
    }
  };

  const getNotificationColor = (type: string) => {
    switch (type) {
      case 'applied': return '#e3f2fd';
      case 'approved': return '#e8f5e9';
      case 'rejected': return '#ffebee';
      default: return '#f5f5f5';
    }
  };

  return (
    <div className="page-shell" style={{ width: 'min(120rem, calc(100vw - 1rem))', maxWidth: '100%' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: 'clamp(1.8rem, 1.45rem + 0.7vw, 2.3rem)', fontWeight: '700' }}>Job Portal</h1>
        <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'center' }}>
          {isAuthenticated && (
            <div style={{ position: 'relative' }}>
              <button
                onClick={openNotifications}
                style={{ background: 'none', border: '1px solid #ccc', borderRadius: '50%', width: '42px', height: '42px', cursor: 'pointer', fontSize: '1.3rem', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}
              >
                🔔
                {unreadCount > 0 && (
                  <span style={{ position: 'absolute', top: '-4px', right: '-4px', background: '#e53935', color: 'white', borderRadius: '50%', width: '20px', height: '20px', fontSize: '0.7rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
            </div>
          )}
          {isAuthenticated && (user?.roles?.includes('farmer') || user?.roles?.includes('organization')) && (
            <Link to="/jobs/create" style={{ padding: '0.7rem 1.25rem', background: '#2e7d32', color: 'white', borderRadius: '8px', textDecoration: 'none', fontWeight: '600', fontSize: 'clamp(0.9rem, 0.85rem + 0.2vw, 1rem)' }}>
              + Create Job Post
            </Link>
          )}
        </div>
      </div>

      {/* Search bar */}
      <form onSubmit={handleSearch} style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title, description, or category..."
          style={{ flex: 1, padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: 'clamp(1rem, 0.95rem + 0.18vw, 1.08rem)' }}
        />
        <button type="submit" style={{ padding: '0.75rem 1.5rem', borderRadius: '8px', background: '#2e7d32', color: 'white', border: 'none', cursor: 'pointer', fontWeight: '600', fontSize: 'clamp(0.95rem, 0.9rem + 0.15vw, 1rem)' }}>Search</button>
      </form>

      {/* Jobs List */}
      {loading ? (
        <p style={{ textAlign: 'center', padding: '3rem', color: '#666' }}>Loading jobs...</p>
      ) : jobs.length === 0 ? (
        <p style={{ textAlign: 'center', padding: '3rem', color: '#666' }}>No jobs found.</p>
      ) : (
        <div style={{ display: 'grid', gap: '1rem' }}>
          {jobs.map((job) => {
            const hasApplied = isAuthenticated && user && job.applicants.includes(user._id);
            return (
              <div key={job._id} style={{ background: 'white', borderRadius: '12px', padding: '1.25rem 1.4rem', border: '1px solid #e0e0e0', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                      <h3 style={{ fontSize: 'clamp(1.15rem, 1.05rem + 0.35vw, 1.35rem)', fontWeight: '600', margin: 0 }}>{job.title}</h3>
                      <span style={{ padding: '0.15rem 0.5rem', borderRadius: '12px', fontSize: '0.7rem', fontWeight: '600', background: job.status === 'open' ? '#e8f5e9' : '#fafafa', color: job.status === 'open' ? '#2e7d32' : '#757575' }}>
                        {job.status.charAt(0).toUpperCase() + job.status.slice(1)}
                      </span>
                      {hasApplied && (
                        <span style={{ padding: '0.15rem 0.5rem', borderRadius: '12px', fontSize: '0.7rem', fontWeight: '600', background: '#e3f2fd', color: '#1565c0' }}>Applied</span>
                      )}
                    </div>
                    <p style={{ color: '#555', margin: '0.3rem 0', fontSize: 'clamp(0.95rem, 0.9rem + 0.15vw, 1.02rem)' }}>{job.description.length > 150 ? job.description.substring(0, 150) + '...' : job.description}</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', margin: '0.4rem 0' }}>
                      {job.category.map((cat, i) => (
                        <span key={i} style={{ background: '#f3e5f5', color: '#7b1fa2', padding: '0.15rem 0.5rem', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '500' }}>{cat}</span>
                      ))}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', fontSize: 'clamp(0.88rem, 0.84rem + 0.15vw, 0.96rem)', color: '#666', marginTop: '0.3rem' }}>
                      {job.location && (job.location.city || job.location.district) && (
                        <span>📍 {[job.location.city, job.location.district].filter(Boolean).join(', ')}</span>
                      )}
                      <span>💰 {formatSalary(job.salary)}</span>
                      {job.deadline && <span>📅 Deadline: {new Date(job.deadline).toLocaleDateString()}</span>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', marginLeft: '1rem', flexShrink: 0 }}>
                    <Link to={`/jobs/${job._id}`} style={{ padding: '0.6rem 1rem', borderRadius: '8px', background: '#f5f5f5', color: '#333', textDecoration: 'none', fontSize: 'clamp(0.85rem, 0.82rem + 0.12vw, 0.95rem)', fontWeight: '600', border: '1px solid #e0e0e0' }}>
                      View Details
                    </Link>
                    {isAuthenticated && job.status === 'open' && !hasApplied && (
                      <button
                        onClick={() => navigate(`/jobs/${job._id}`)}
                        style={{ padding: '0.6rem 1rem', borderRadius: '8px', background: '#2e7d32', color: 'white', border: 'none', cursor: 'pointer', fontSize: 'clamp(0.85rem, 0.82rem + 0.12vw, 0.95rem)', fontWeight: '600' }}
                      >
                        Apply Now
                      </button>
                    )}
                    {isAuthenticated && <ReportButton referenceType="job" referenceId={job._id} reportedUser={typeof job.postedBy === 'object' ? job.postedBy._id : job.postedBy} />}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Notification Overlay */}
      {showNotifications && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(13,18,9,0.78)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', paddingTop: '5rem' }} onClick={() => setShowNotifications(false)}>
          <div style={{ background: 'linear-gradient(180deg, #fcfdf8 0%, #f7faef 100%)', borderRadius: '16px', width: '100%', maxWidth: '520px', maxHeight: '70vh', overflow: 'auto', boxShadow: '0 8px 32px rgba(28,45,15,0.24)', border: '1px solid #d7e4c8' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '1.2rem 1.5rem', borderBottom: '1px solid #e0e0e0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Notifications</h2>
              <button onClick={() => setShowNotifications(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.5rem', color: '#666' }}>×</button>
            </div>
            <div style={{ padding: '0.5rem' }}>
              {notifications.length === 0 ? (
                <p style={{ textAlign: 'center', padding: '2rem', color: '#999' }}>No notifications yet</p>
              ) : (
                notifications.map((notif) => (
                  <div key={notif._id} style={{ padding: '0.8rem 1rem', margin: '0.3rem', borderRadius: '10px', background: notif.isRead ? 'white' : getNotificationColor(notif.type), border: `1px solid ${notif.isRead ? '#f0f0f0' : '#e0e0e0'}` }}>
                    <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
                      <span style={{ fontSize: '1.2rem' }}>{getNotificationIcon(notif.type)}</span>
                      <div style={{ flex: 1 }}>
                        <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: notif.isRead ? '400' : '600' }}>{notif.message}</p>
                        {notif.appointmentDate && (
                          <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.8rem', color: '#2e7d32', fontWeight: '500' }}>
                            📅 Appointment: {new Date(notif.appointmentDate).toLocaleString()}
                          </p>
                        )}
                        <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.75rem', color: '#999' }}>
                          {new Date(notif.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Login prompt */}
      {!isAuthenticated && (
        <div style={{ textAlign: 'center', padding: '1.5rem', background: '#fff3e0', borderRadius: '12px', marginTop: '1.5rem' }}>
          <p style={{ margin: 0, color: '#e65100' }}>
            <Link to="/login" style={{ color: '#e65100', fontWeight: '600' }}>Log in</Link> to apply for jobs
          </p>
        </div>
      )}
    </div>
  );
};

export default Jobs;

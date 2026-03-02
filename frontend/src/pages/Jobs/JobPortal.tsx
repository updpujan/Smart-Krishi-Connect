import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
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

const JobPortal: React.FC = () => {
    const [jobs, setJobs] = useState<Job[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const { isAuthenticated, user } = useAuth();
    const navigate = useNavigate();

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
            const params = new URLSearchParams();
            if (search) params.append('search', search);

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

    const fetchNotifications = async () => {
        try {
            const { data } = await api.get('/jobs/notifications');
            setNotifications(data.data.notifications);
            setUnreadCount(data.data.unreadCount);
        } catch (error) {
            console.error('Error fetching notifications:', error);
        }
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

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        fetchJobs();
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

    if (loading) {
        return <div className="text-center py-16 text-gray-600">Loading...</div>;
    }

    return (
        <div className="p-8">
            <div className="mb-8">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h1 className="text-[#2d5016] text-3xl font-bold mb-4">Browse Jobs</h1>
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
                </div>
                <form onSubmit={handleSearch} className="flex gap-4 flex-wrap">
                    <input
                        type="text"
                        placeholder="Search by title, description, or category..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="px-3 py-2 border border-gray-300 rounded text-base flex-1 min-w-[200px]"
                    />
                    <button type="submit" className="bg-[#2d5016] text-white px-4 py-2 rounded border-none cursor-pointer hover:bg-[#4a7c2a]">
                        Search
                    </button>
                </form>
            </div>

            <div className="flex flex-col gap-6">
                {jobs.length === 0 ? (
                    <div className="text-center py-16 text-gray-600">No jobs found</div>
                ) : (
                    jobs.map((job) => {
                        const hasApplied = isAuthenticated && user && job.applicants?.includes(user._id);
                        return (
                            <div key={job._id} className="bg-white p-6 rounded-lg shadow-md">
                                <div className="flex justify-between items-start mb-4">
                                    <div style={{ flex: 1 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                            <h3 className="text-[#2d5016] text-xl font-semibold" style={{ margin: 0 }}>{job.title}</h3>
                                            <span className={`px-3 py-1 rounded text-xs font-medium ${job.status === 'open' ? 'bg-green-100 text-green-800' : job.status === 'closed' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'}`}>
                                                {job.status}
                                            </span>
                                            {hasApplied && (
                                                <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded text-xs font-medium">Applied</span>
                                            )}
                                        </div>
                                        {/* Categories as tags */}
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', margin: '0.4rem 0' }}>
                                            {job.category.map((cat, i) => (
                                                <span key={i} style={{ background: '#f3e5f5', color: '#7b1fa2', padding: '0.15rem 0.5rem', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '500' }}>{cat}</span>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <p className="text-gray-600 mb-4 leading-relaxed">{job.description.substring(0, 200)}...</p>
                                <div className="flex flex-wrap gap-4 mb-4 text-sm text-gray-600">
                                    {job.location && (job.location.city || job.location.district) && (
                                        <span>📍 {[job.location.city, job.location.district].filter(Boolean).join(', ')}</span>
                                    )}
                                    <span>💰 {formatSalary(job.salary)}</span>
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
                                        {isAuthenticated && job.status === 'open' && !hasApplied && (
                                            <button onClick={() => navigate(`/job-portal/job/${job._id}`)} className="bg-green-500 text-white px-4 py-2 rounded border-none cursor-pointer hover:bg-green-600">
                                                Apply Now
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Notification Overlay */}
            {showNotifications && (
                <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', paddingTop: '5rem' }} onClick={() => setShowNotifications(false)}>
                    <div style={{ background: 'white', borderRadius: '16px', width: '100%', maxWidth: '500px', maxHeight: '70vh', overflow: 'auto', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' }} onClick={(e) => e.stopPropagation()}>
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
        </div>
    );
};

export default JobPortal;

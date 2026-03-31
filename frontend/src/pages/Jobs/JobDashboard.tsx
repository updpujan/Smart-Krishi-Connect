import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';

interface JobStats {
    totalJobs: number;
    openJobs: number;
    closedJobs: number;
    filledJobs: number;
    expiredJobs: number;
    totalApplications: number;
    pendingApplications: number;
    recentApplications: any[];
}

const JobDashboard: React.FC = () => {
    const [stats, setStats] = useState<JobStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const { user } = useAuth();

    useEffect(() => {
        fetchStats();
    }, []);

    const fetchStats = async () => {
        try {
            const response = await api.get('/jobs/stats');
            if (response.data.success) {
                setStats(response.data.data);
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to fetch dashboard stats');
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    if (loading) {
        return <div className="p-4 text-center text-gray-600 sm:p-6 lg:p-8">Loading dashboard...</div>;
    }

    if (error) {
        return (
            <div className="p-4 sm:p-6 lg:p-8">
                <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg">{error}</div>
            </div>
        );
    }

    if (!stats) {
        return <div className="p-4 text-center text-gray-600 sm:p-6 lg:p-8">No data available</div>;
    }

    return (
        <div className="p-4 sm:p-6 lg:p-8">
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-gray-800 2xl:text-3xl">Welcome back, {user?.name}</h1>
                <p className="text-gray-500 2xl:text-base">Here's an overview of your job postings.</p>
            </div>

            {/* Stats Grid */}
            <div className="mb-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4 2xl:gap-5">
                <div className="rounded-lg border border-gray-100 bg-white p-6 shadow-sm 2xl:p-7">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-sm font-medium text-gray-500 2xl:text-base">Total Jobs</h3>
                        <span className="p-2 bg-blue-100 text-blue-600 rounded-full">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                            </svg>
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800 2xl:text-3xl">{stats.totalJobs}</p>
                </div>

                <div className="rounded-lg border border-gray-100 bg-white p-6 shadow-sm 2xl:p-7">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-sm font-medium text-gray-500 2xl:text-base">Open Jobs</h3>
                        <span className="p-2 bg-green-100 text-green-600 rounded-full">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800 2xl:text-3xl">{stats.openJobs}</p>
                    {stats.expiredJobs > 0 && (
                        <p className="mt-1 text-xs text-yellow-600 2xl:text-sm">{stats.expiredJobs} expired</p>
                    )}
                </div>

                <div className="rounded-lg border border-gray-100 bg-white p-6 shadow-sm 2xl:p-7">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-sm font-medium text-gray-500 2xl:text-base">Total Applications</h3>
                        <span className="p-2 bg-purple-100 text-purple-600 rounded-full">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800 2xl:text-3xl">{stats.totalApplications}</p>
                    <p className="mt-1 text-xs text-gray-500 2xl:text-sm">{stats.pendingApplications} pending</p>
                </div>

                <div className="rounded-lg border border-gray-100 bg-white p-6 shadow-sm 2xl:p-7">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-sm font-medium text-gray-500 2xl:text-base">Filled Jobs</h3>
                        <span className="p-2 bg-yellow-100 text-yellow-600 rounded-full">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-gray-800 2xl:text-3xl">{stats.filledJobs}</p>
                    <p className="mt-1 text-xs text-gray-500 2xl:text-sm">{stats.closedJobs} closed</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Recent Applications */}
                <div className="rounded-lg border border-gray-100 bg-white p-6 shadow-sm lg:col-span-2 2xl:p-7">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-lg font-bold text-gray-800 2xl:text-xl">Recent Applications</h2>
                        <Link to="/job-portal/my-jobs" className="text-sm text-[#2d5016] hover:underline 2xl:text-base">View All</Link>
                    </div>
                    {stats.recentApplications.length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="min-w-full text-sm xl:text-base">
                                <thead>
                                    <tr className="border-b border-gray-100">
                                        <th className="py-3 text-left font-medium text-gray-500 xl:py-4">Applicant</th>
                                        <th className="py-3 text-left font-medium text-gray-500 xl:py-4">Job</th>
                                        <th className="py-3 text-left font-medium text-gray-500 xl:py-4">Date</th>
                                        <th className="py-3 text-left font-medium text-gray-500 xl:py-4">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {stats.recentApplications.map((app: any) => (
                                        <tr key={app._id} className="border-b border-gray-50 last:border-none">
                                            <td className="py-3 text-gray-900 xl:py-4">
                                                {typeof app.applicant === 'object' ? (app.applicant.organizationName || app.applicant.name) : 'Unknown'}
                                            </td>
                                            <td className="py-3 text-gray-600 xl:py-4">
                                                {typeof app.job === 'object' ? app.job.title : 'Job'}
                                            </td>
                                            <td className="py-3 text-gray-500 xl:py-4">{formatDate(app.createdAt)}</td>
                                            <td className="py-3 xl:py-4">
                                                <span className={`px-2 py-0.5 rounded text-xs ${app.status === 'pending' ? 'bg-yellow-50 text-yellow-700 border border-yellow-200' :
                                                        app.status === 'approved' ? 'bg-green-50 text-green-700 border border-green-200' :
                                                            app.status === 'rejected' ? 'bg-red-50 text-red-700 border border-red-200' :
                                                                'bg-blue-50 text-blue-700 border border-blue-200'
                                                    }`}>
                                                    {app.status}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="text-gray-500 text-center py-8">No applications yet</p>
                    )}
                </div>

                {/* Quick Actions */}
                <div className="rounded-lg border border-gray-100 bg-white p-6 shadow-sm 2xl:p-7">
                    <h2 className="mb-4 text-lg font-bold text-gray-800 2xl:text-xl">Quick Actions</h2>
                    <div className="space-y-3">
                        <Link to="/job-portal/my-jobs" className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                            <span className="p-2 bg-[#2d5016] text-white rounded-full">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                                </svg>
                            </span>
                            <span className="font-medium text-gray-700 2xl:text-base">Create Job Post</span>
                        </Link>
                        <Link to="/job-portal/jobs" className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                            <span className="p-2 bg-blue-600 text-white rounded-full">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                            </span>
                            <span className="font-medium text-gray-700 2xl:text-base">Browse Jobs</span>
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default JobDashboard;

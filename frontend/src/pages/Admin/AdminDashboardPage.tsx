import React, { useState, useEffect } from 'react';
import api from '../../utils/api';

const AdminDashboardPage: React.FC = () => {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const response = await api.get('/admin/dashboard');
      if (response.data.success) {
        setStats(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full">Loading...</div>;
  }

  return (
    <div className="page-shell-wide space-y-6">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-800 sm:text-3xl mb-2">Dashboard Overview</h1>
        <p className="text-gray-600">Welcome to the admin dashboard</p>
      </div>

      {stats && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h3 className="text-gray-600 text-sm mb-2 uppercase">Total Users</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.users?.total || 0}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h3 className="text-gray-600 text-sm mb-2 uppercase">Farmers</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.users?.farmers || 0}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h3 className="text-gray-600 text-sm mb-2 uppercase">Organizations</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.users?.organizations || 0}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h3 className="text-gray-600 text-sm mb-2 uppercase">Experts</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.users?.experts || 0}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h3 className="text-gray-600 text-sm mb-2 uppercase">Pending Applications (Role)</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.applications?.pending || 0}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h3 className="text-gray-600 text-sm mb-2 uppercase">Pending Reports (Issues)</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.reports?.pending || 0}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h3 className="text-gray-600 text-sm mb-2 uppercase">Total Products</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.marketplace?.products || 0}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h3 className="text-gray-600 text-sm mb-2 uppercase">Total Jobs</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.jobs?.total || 0}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboardPage;

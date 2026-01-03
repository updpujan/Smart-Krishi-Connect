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
    <div className="p-8 min-h-full">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Dashboard Overview</h1>
        <p className="text-gray-600">Welcome to the admin dashboard</p>
      </div>

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-gray-600 text-sm mb-2 uppercase">Total Users</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.users?.total || 0}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-gray-600 text-sm mb-2 uppercase">Farmers</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.users?.farmers || 0}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-gray-600 text-sm mb-2 uppercase">Organizations</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.users?.organizations || 0}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-gray-600 text-sm mb-2 uppercase">Experts</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.users?.experts || 0}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-gray-600 text-sm mb-2 uppercase">Pending Applications (Role)</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.applications?.pending || 0}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-gray-600 text-sm mb-2 uppercase">Pending Reports (Issues)</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.reports?.pending || 0}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-gray-600 text-sm mb-2 uppercase">Total Products</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.marketplace?.products || 0}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h3 className="text-gray-600 text-sm mb-2 uppercase">Total Jobs</h3>
            <p className="text-4xl font-bold text-[#2d5016]">{stats.jobs?.total || 0}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboardPage;


import React from 'react';

const AdminSystemPage: React.FC = () => {
  return (
    <div className="p-8 min-h-full">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">System Settings</h1>
        <p className="text-gray-600">Manage system configuration and settings</p>
      </div>

      <div className="bg-white rounded-lg shadow-md p-8">
        <div className="space-y-6">
          <div>
            <h3 className="text-xl font-semibold text-gray-800 mb-4">System Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-gray-50 rounded">
                <p className="text-sm text-gray-600 mb-1">System Status</p>
                <p className="text-lg font-semibold text-green-600">Operational</p>
              </div>
              <div className="p-4 bg-gray-50 rounded">
                <p className="text-sm text-gray-600 mb-1">Database Status</p>
                <p className="text-lg font-semibold text-green-600">Connected</p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xl font-semibold text-gray-800 mb-4">Maintenance</h3>
            <div className="space-y-4">
              <button className="bg-blue-500 text-white px-6 py-2 rounded hover:bg-blue-600">
                Clear Cache
              </button>
              <button className="bg-yellow-500 text-white px-6 py-2 rounded hover:bg-yellow-600 ml-4">
                Backup Database
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminSystemPage;


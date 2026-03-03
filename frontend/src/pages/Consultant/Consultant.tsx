import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { ExpertPackage } from '../../types';
import ReportButton from '../../components/Report/ReportButton';
import MeetingsDropdown from '../../components/MeetingsDropdown';

const Consultant: React.FC = () => {
  const [packages, setPackages] = useState<ExpertPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    fetchPackages();
    if (isAuthenticated && user?.roles.includes('expert')) {
      fetchUnreadCount();
    }
  }, [isAuthenticated, user]);

  const fetchPackages = async () => {
    try {
      const response = await api.get('/packages');
      if (response.data.success) {
        setPackages(response.data.data);
      }
    } catch (error) {
      console.error('Error fetching packages:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUnreadCount = async () => {
    try {
      const response = await api.get('/expert/subscribers');
      if (response.data.success) {
        const totalUnread = response.data.data.reduce(
          (sum: number, item: any) => sum + (item.unreadCount || 0),
          0
        );
        setUnreadCount(totalUnread);
      }
    } catch (error) {
      console.error('Error fetching unread count:', error);
    }
  };

  if (loading) {
    return <div className="text-center py-16 text-gray-600">Loading...</div>;
  }

  const canCreatePackage = isAuthenticated && user && user.roles.includes('expert');

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="mb-8">
        <div className="flex justify-between items-center mb-4 flex-col sm:flex-row gap-4">
          <div>
            <h1 className="text-[#2d5016] text-3xl font-bold mb-2">Expert Consultant Packages</h1>
            <p className="text-gray-600">Connect with agricultural experts for personalized consultation</p>
          </div>
          <div className="flex gap-4 items-center">
            {isAuthenticated && <MeetingsDropdown />}
            {canCreatePackage && (
              <Link
                to="/consultant/create-package"
                className="bg-[#2d5016] text-white px-6 py-3 rounded no-underline transition-colors hover:bg-[#4a7c2a] whitespace-nowrap"
              >
                + Create Package
              </Link>
            )}
            {isAuthenticated && user?.roles.includes('expert') && (
              <Link
                to="/consultant/dashboard"
                className="relative bg-blue-600 text-white px-6 py-3 rounded no-underline transition-colors hover:bg-blue-700 whitespace-nowrap flex items-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                Messages
                {unreadCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </Link>
            )}
          </div>
        </div>
        {!isAuthenticated && (
          <div className="bg-blue-50 border border-blue-200 rounded p-4 text-center">
            <p>Please <Link to="/login" className="text-[#2d5016] font-medium hover:underline">login</Link> to purchase packages and chat with experts</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {packages.length === 0 ? (
          <div className="col-span-full text-center py-16 text-gray-600">
            No packages available yet
          </div>
        ) : (
          packages.map((pkg) => (
            <div key={pkg._id} className="bg-white p-6 rounded-lg shadow-md hover:shadow-lg transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  {typeof pkg.expert === 'object' && pkg.expert.avatar ? (
                    <img
                      src={pkg.expert.avatar}
                      alt={pkg.expert.name}
                      className="w-12 h-12 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-[#2d5016] text-white flex items-center justify-center font-semibold">
                      {typeof pkg.expert === 'object' ? pkg.expert.name.charAt(0).toUpperCase() : 'E'}
                    </div>
                  )}
                  <div>
                    <h3 className="font-semibold text-gray-800">
                      {typeof pkg.expert === 'object' ? pkg.expert.name : 'Expert'}
                    </h3>
                    {typeof pkg.expert === 'object' && pkg.expert.organizationName && (
                      <p className="text-sm text-gray-500">{pkg.expert.organizationName}</p>
                    )}
                  </div>
                </div>
                {typeof pkg.expert === 'object' && (
                  <ReportButton
                    referenceType="other"
                    referenceId={pkg._id}
                    reportedUser={pkg.expert._id}
                    variant="icon"
                  />
                )}
              </div>

              {pkg.image && (
                <img
                  src={pkg.image.startsWith('http') ? pkg.image : `http://localhost:5000${pkg.image}`}
                  alt={pkg.title}
                  className="w-full h-40 object-cover rounded-t-lg mb-4 -mt-6 -mx-6" style={{ width: 'calc(100% + 3rem)' }}
                />
              )}

              <h4 className="text-[#2d5016] text-xl font-semibold mb-2">{pkg.title}</h4>
              <p className="text-gray-600 text-sm mb-4 line-clamp-3">{pkg.description}</p>

              {pkg.expertise && pkg.expertise.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {pkg.expertise.slice(0, 3).map((skill, index) => (
                    <span key={index} className="bg-green-100 text-green-800 px-2 py-1 rounded text-xs">
                      {skill}
                    </span>
                  ))}
                  {pkg.expertise.length > 3 && (
                    <span className="text-xs text-gray-500">+{pkg.expertise.length - 3} more</span>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-2xl font-bold text-[#2d5016]">
                    NRS {pkg.price.toLocaleString()}
                  </p>
                  <p className="text-xs text-gray-500">{pkg.duration} hour(s) consultation</p>
                </div>
                <div className="text-right">
                  {pkg.averageRating !== undefined && pkg.averageRating > 0 ? (
                    <>
                      <div className="flex items-center gap-1">
                        <span className="text-yellow-500">★</span>
                        <span className="font-semibold">{pkg.averageRating.toFixed(1)}</span>
                      </div>
                      <p className="text-xs text-gray-500">{pkg.totalRatings} reviews</p>
                    </>
                  ) : (
                    <p className="text-xs text-gray-400">No reviews yet</p>
                  )}
                </div>
              </div>

              <Link
                to={`/consultant/package/${pkg._id}`}
                className="block w-full bg-[#2d5016] text-white text-center px-4 py-2 rounded no-underline transition-colors hover:bg-[#4a7c2a]"
              >
                View Details
              </Link>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Consultant;

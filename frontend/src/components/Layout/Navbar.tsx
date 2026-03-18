import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import AvatarCircle from '../Common/AvatarCircle';

const Navbar: React.FC = () => {
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
    setShowProfileMenu(false);
  };

  const handleProfileClick = () => {
    navigate('/profile');
    setShowProfileMenu(false);
  };

  return (
    <nav className="bg-[#2d5016] text-white py-4 shadow-md">
      <div className="max-w-7xl mx-auto px-8 flex justify-between items-center flex-col md:flex-row gap-4">
        <Link to="/" className="text-2xl font-bold text-white no-underline">
          SmartAgriConnect
        </Link>
        <div className="flex gap-6 items-center flex-wrap justify-center">
          {isAuthenticated ? (
            <>
              <Link to="/" className="text-white no-underline hover:opacity-80 transition-opacity">Home</Link>
              <Link to={user?.roles.includes('expert') ? '/expert' : '/consultant/hub'} className="text-white no-underline hover:opacity-80 transition-opacity">Consultant</Link>
              <Link to={(!user?.roles.includes('farmer') && !user?.roles.includes('organization')) ? '/buyer/marketplace' : '/vendor/dashboard'} className="text-white no-underline hover:opacity-80 transition-opacity">Marketplace</Link>
              <Link to={(user?.roles.includes('farmer') || user?.roles.includes('organization')) ? '/job-portal' : '/jobs'} className="text-white no-underline hover:opacity-80 transition-opacity">Job Portal</Link>
              <Link to="/community" className="text-white no-underline hover:opacity-80 transition-opacity">Forum</Link>
              {(user?.roles.includes('farmer') || user?.roles.includes('organization')) && (
                <Link to="/farm-dashboard" className="text-white no-underline hover:opacity-80 transition-opacity">Farm</Link>
              )}

              {/* Profile Dropdown */}
              <div className="relative">
                <button
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  className="w-10 h-10 hover:opacity-90 transition-opacity font-bold overflow-hidden border-2 border-[#5a8c3a] rounded-full"
                >
                  <AvatarCircle avatar={user?.avatar} name={user?.name || 'U'} size="md" className="border-0" />
                </button>
                {showProfileMenu && (
                  <div className="absolute right-0 mt-2 w-48 bg-white text-black rounded-lg shadow-lg z-50">
                    <button
                      onClick={handleProfileClick}
                      className="w-full text-left px-4 py-3 hover:bg-gray-100 transition-colors rounded-t-lg"
                    >
                      Profile
                    </button>
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-3 hover:bg-gray-100 transition-colors rounded-b-lg border-t border-gray-200"
                    >
                      Logout
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link to="/" className="text-white no-underline hover:opacity-80 transition-opacity">Home</Link>
              <Link to="/marketplace" className="text-white no-underline hover:opacity-80 transition-opacity">Marketplace</Link>
              <Link to="/consultant" className="text-white no-underline hover:opacity-80 transition-opacity">Consultant</Link>
              <Link to="/jobs" className="text-white no-underline hover:opacity-80 transition-opacity">Job Portal</Link>
              <Link to="/community" className="text-white no-underline hover:opacity-80 transition-opacity">Forum</Link>
              <Link to="/login" className="text-white no-underline hover:opacity-80 transition-opacity">Login</Link>
              <Link to="/register" className="bg-[#4a7c2a] text-white border-none px-4 py-2 rounded cursor-pointer transition-colors hover:bg-[#5a8c3a] no-underline">Register</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;


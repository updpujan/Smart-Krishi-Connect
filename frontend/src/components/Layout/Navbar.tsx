import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const Navbar: React.FC = () => {
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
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
              {(!user?.roles.includes('farmer') && !user?.roles.includes('organization')) && (
                <Link to="/marketplace" className="text-white no-underline hover:opacity-80 transition-opacity">Marketplace</Link>
              )}
              <Link to={user?.roles.includes('expert') ? '/expert' : '/consultant'} className="text-white no-underline hover:opacity-80 transition-opacity">Consultant</Link>
              {(user?.roles.includes('farmer') || user?.roles.includes('organization')) && (
                <Link to="/vendor/dashboard" className="text-white no-underline hover:opacity-80 transition-opacity">Vendor Dashboard</Link>
              )}
              {(!user?.roles.includes('farmer') && !user?.roles.includes('organization')) && (
                <Link to="/messages" className="text-white no-underline hover:opacity-80 transition-opacity">Messages</Link>
              )}
              <Link to={(user?.roles.includes('farmer') || user?.roles.includes('organization')) ? '/job-portal' : '/jobs'} className="text-white no-underline hover:opacity-80 transition-opacity">Job Portal</Link>
              <Link to="/forum" className="text-white no-underline hover:opacity-80 transition-opacity">Forum</Link>
              <Link to="/profile" className="text-white no-underline hover:opacity-80 transition-opacity">Profile</Link>
              <button onClick={handleLogout} className="bg-[#4a7c2a] text-white border-none px-4 py-2 rounded cursor-pointer transition-colors hover:bg-[#5a8c3a]">Logout</button>
            </>
          ) : (
            <>
              <Link to="/" className="text-white no-underline hover:opacity-80 transition-opacity">Home</Link>
              <Link to="/marketplace" className="text-white no-underline hover:opacity-80 transition-opacity">Marketplace</Link>
              <Link to="/consultant" className="text-white no-underline hover:opacity-80 transition-opacity">Consultant</Link>
              <Link to="/jobs" className="text-white no-underline hover:opacity-80 transition-opacity">Job Portal</Link>
              <Link to="/forum" className="text-white no-underline hover:opacity-80 transition-opacity">Forum</Link>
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


import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import AvatarCircle from '../Common/AvatarCircle';
import { showSuccessToast } from '@/lib/feedback';

const Navbar: React.FC = () => {
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    showSuccessToast('Logged out successfully');
    navigate('/login');
    setShowProfileMenu(false);
    setMobileMenuOpen(false);
  };

  const handleProfileClick = () => {
    navigate('/profile');
    setShowProfileMenu(false);
    setMobileMenuOpen(false);
  };

  const closeMenus = () => {
    setShowProfileMenu(false);
    setMobileMenuOpen(false);
  };

  const authenticatedLinks = [
    { label: 'Home', path: '/' },
    { label: 'Consultant', path: user?.roles.includes('expert') ? '/expert' : '/consultant/hub' },
    { label: 'Marketplace', path: (!user?.roles.includes('farmer') && !user?.roles.includes('organization')) ? '/buyer/marketplace' : '/vendor/dashboard' },
    { label: 'Job Portal', path: (user?.roles.includes('farmer') || user?.roles.includes('organization')) ? '/job-portal' : '/jobs' },
    { label: 'Forum', path: '/community' },
    ...((user?.roles.includes('farmer') || user?.roles.includes('organization'))
      ? [{ label: 'Farm', path: '/farm-dashboard' }]
      : []),
  ];

  const guestLinks = [
    { label: 'Home', path: '/' },
    { label: 'Marketplace', path: '/marketplace' },
    { label: 'Consultant', path: '/consultant' },
    { label: 'Job Portal', path: '/jobs' },
    { label: 'Forum', path: '/community' },
  ];

  return (
    <nav className="bg-[#2d5016] text-white py-4 shadow-md">
      <div className="app-frame flex flex-wrap items-center justify-between gap-4">
        <Link to="/" className="text-xl font-bold text-white no-underline sm:text-2xl" onClick={closeMenus}>
          SmartAgriConnect
        </Link>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg border border-white/20 p-2 text-white transition-colors hover:bg-white/10 md:hidden"
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={mobileMenuOpen ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'} />
            </svg>
          </button>

          <div className="hidden items-center gap-6 md:flex md:flex-wrap md:justify-end">
            {isAuthenticated ? (
              <>
                {authenticatedLinks.map((link) => (
                  <Link key={link.label} to={link.path} className="text-white no-underline hover:opacity-80 transition-opacity">
                    {link.label}
                  </Link>
                ))}

                <div className="relative">
                  <button
                    onClick={() => setShowProfileMenu(!showProfileMenu)}
                    type="button"
                    className="h-10 w-10 overflow-hidden rounded-full border-2 border-[#5a8c3a] font-bold transition-opacity hover:opacity-90"
                  >
                    <AvatarCircle avatar={user?.avatar} name={user?.name || 'U'} size="md" className="border-0" />
                  </button>
                  {showProfileMenu && (
                    <div className="app-popover-panel absolute right-0 z-50 mt-2 w-52 overflow-hidden text-[#223216]">
                      <button
                        onClick={handleProfileClick}
                        className="w-full px-4 py-3 text-left transition-colors hover:bg-[#eef5e2]"
                      >
                        Profile
                      </button>
                      <button
                        onClick={handleLogout}
                        className="w-full border-t border-[#dbe5cf] px-4 py-3 text-left text-[#8b2d2d] transition-colors hover:bg-[#f8e9e7]"
                      >
                        Logout
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                {guestLinks.map((link) => (
                  <Link key={link.label} to={link.path} className="text-white no-underline hover:opacity-80 transition-opacity">
                    {link.label}
                  </Link>
                ))}
                <Link to="/login" className="text-white no-underline hover:opacity-80 transition-opacity">Login</Link>
                <Link to="/register" className="bg-[#4a7c2a] text-white border-none px-4 py-2 rounded cursor-pointer transition-colors hover:bg-[#5a8c3a] no-underline">Register</Link>
              </>
            )}
          </div>
        </div>
      </div>

      <div className={`app-frame overflow-hidden transition-[max-height,opacity] duration-300 md:hidden ${mobileMenuOpen ? 'max-h-[70vh] pb-2 opacity-100' : 'max-h-0 opacity-0'}`}>
        <div className="mt-2 rounded-2xl border border-white/10 bg-white/10 p-3 backdrop-blur-sm">
          {isAuthenticated ? (
            <div className="space-y-1">
              {authenticatedLinks.map((link) => (
                <Link
                  key={link.label}
                  to={link.path}
                  onClick={closeMenus}
                  className="block rounded-xl px-3 py-2 text-white no-underline transition-colors hover:bg-white/10"
                >
                  {link.label}
                </Link>
              ))}
              <button
                type="button"
                onClick={handleProfileClick}
                className="block w-full rounded-xl px-3 py-2 text-left text-white transition-colors hover:bg-white/10"
              >
                Profile
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="block w-full rounded-xl px-3 py-2 text-left text-white transition-colors hover:bg-white/10"
              >
                Logout
              </button>
            </div>
          ) : (
            <div className="space-y-1">
              {guestLinks.map((link) => (
                <Link
                  key={link.label}
                  to={link.path}
                  onClick={closeMenus}
                  className="block rounded-xl px-3 py-2 text-white no-underline transition-colors hover:bg-white/10"
                >
                  {link.label}
                </Link>
              ))}
              <Link to="/login" onClick={closeMenus} className="block rounded-xl px-3 py-2 text-white no-underline transition-colors hover:bg-white/10">Login</Link>
              <Link to="/register" onClick={closeMenus} className="mt-2 block rounded-xl bg-[#4a7c2a] px-4 py-2 text-center text-white no-underline transition-colors hover:bg-[#5a8c3a]">Register</Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;

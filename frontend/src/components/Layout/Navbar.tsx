import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import AvatarCircle from '../Common/AvatarCircle';
import { showSuccessToast } from '@/lib/feedback';
import logo from '../../../logo.png';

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

  const desktopLinkClassName =
    "rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-base font-normal text-white no-underline transition-colors hover:border-white/35 hover:bg-white/10";
  const mobileLinkClassName =
    "block rounded-xl px-3 py-2 font-normal text-white no-underline transition-colors hover:bg-white/10";

  return (
    <nav className="bg-[#2d5016] py-3 text-white shadow-md">
      <div className="app-frame flex flex-nowrap items-center justify-between gap-3">
        <Link to="/" className="flex items-center no-underline" onClick={closeMenus} aria-label="SmartAgriConnect home">
          <img
            src={logo}
            alt="SmartAgriConnect"
            className="block h-12 w-auto max-w-[9rem] object-contain sm:h-14 sm:max-w-[12rem] lg:h-16 lg:max-w-[16rem]"
          />
        </Link>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg border border-white/20 p-2 text-white transition-colors hover:bg-white/10 lg:hidden"
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={mobileMenuOpen ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'} />
            </svg>
          </button>

          <div className="hidden items-center gap-6 lg:flex lg:flex-wrap lg:justify-end">
            {isAuthenticated ? (
              <>
                {authenticatedLinks.map((link) => (
                  <Link
                    key={link.label}
                    to={link.path}
                    className={desktopLinkClassName}
                    style={{ fontFamily: 'Times New Roman, Times, serif' }}
                  >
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
                  <Link
                    key={link.label}
                    to={link.path}
                    className={desktopLinkClassName}
                    style={{ fontFamily: 'Times New Roman, Times, serif' }}
                  >
                    {link.label}
                  </Link>
                ))}
                <Link
                  to="/login"
                  className={desktopLinkClassName}
                  style={{ fontFamily: 'Times New Roman, Times, serif' }}
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-full border border-white/20 bg-[#4a7c2a] px-3 py-1.5 text-base font-normal text-white no-underline transition-colors hover:border-white/35 hover:bg-[#5a8c3a]"
                  style={{ fontFamily: 'Times New Roman, Times, serif' }}
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      <div className={`app-frame overflow-hidden transition-[max-height,opacity] duration-300 lg:hidden ${mobileMenuOpen ? 'max-h-[70vh] pb-2 opacity-100' : 'max-h-0 opacity-0'}`}>
        <div className="mt-2 rounded-2xl border border-white/10 bg-white/10 p-3 backdrop-blur-sm">
          {isAuthenticated ? (
            <div className="space-y-1">
              {authenticatedLinks.map((link) => (
                <Link
                  key={link.label}
                  to={link.path}
                  onClick={closeMenus}
                  className={mobileLinkClassName}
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
                  className={mobileLinkClassName}
                >
                  {link.label}
                </Link>
              ))}
              <Link to="/login" onClick={closeMenus} className={mobileLinkClassName}>Login</Link>
              <Link to="/register" onClick={closeMenus} className="mt-2 block rounded-xl bg-[#4a7c2a] px-4 py-2 text-center font-normal text-white no-underline transition-colors hover:bg-[#5a8c3a]">Register</Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;

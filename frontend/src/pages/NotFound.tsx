import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NotFound: React.FC = () => {
    const { user, isAuthenticated } = useAuth();
    const navigate = useNavigate();

    const quickLinks = isAuthenticated ? [
        { label: 'Home', href: '/' },
        { label: 'Consultant', href: user?.roles.includes('expert') ? '/expert' : '/consultant/hub' },
        { label: 'Marketplace', href: (!user?.roles.includes('farmer') && !user?.roles.includes('organization')) ? '/buyer/marketplace' : '/vendor/dashboard' },
        { label: 'Job Portal', href: (user?.roles.includes('farmer') || user?.roles.includes('organization')) ? '/job-portal' : '/jobs' },
        { label: 'Forum', href: '/community' },
        ...((user?.roles.includes('farmer') || user?.roles.includes('organization'))
            ? [{ label: 'Farm', href: '/farm-dashboard' }]
            : []),
    ] : [
        { label: 'Home', href: '/' },
        { label: 'Marketplace', href: '/marketplace' },
        { label: 'Consultant', href: '/consultant' },
        { label: 'Job Portal', href: '/jobs' },
        { label: 'Forum', href: '/community' },
    ];

    return (
        <div className="min-h-[calc(100vh-64px)] bg-gray-50 flex items-center justify-center px-4">
            <div className="max-w-md w-full text-center">
                {/* Big 404 number */}
                <div className="mb-6">
                    <span className="text-[120px] font-black leading-none text-[#2d5016] opacity-10 select-none">
                        404
                    </span>
                </div>

                {/* Icon */}
                <div className="text-6xl mb-4">🌾</div>

                {/* Heading */}
                <h1 className="text-3xl font-bold text-gray-800 mb-3">Page Not Found</h1>
                <p className="text-gray-500 mb-8 leading-relaxed">
                    Sorry, the page you're looking for doesn't exist or may have been moved.
                    Let's get you back on track.
                </p>

                {/* Action buttons */}
                <div className="flex gap-3 justify-center flex-wrap">
                    <button
                        onClick={() => navigate(-1)}
                        className="bg-gray-100 text-gray-700 px-6 py-3 rounded-lg font-semibold text-sm hover:bg-gray-200 transition-colors border-none cursor-pointer"
                    >
                        ← Go Back
                    </button>
                    <Link
                        to="/"
                        className="bg-[#2d5016] text-white px-6 py-3 rounded-lg font-semibold text-sm hover:bg-[#1e3a0f] transition-colors no-underline"
                    >
                        Go to Home
                    </Link>
                </div>

                {/* Quick links */}
                <div className="mt-10 pt-8 border-t border-gray-200">
                    <p className="text-xs text-gray-400 uppercase tracking-widest font-semibold mb-4">
                        Quick Links
                    </p>
                    <div className="flex flex-wrap gap-2 justify-center">
                        {quickLinks.map(({ label, href }) => (
                            <Link
                                key={label}
                                to={href}
                                className="text-sm text-[#2d5016] hover:underline no-underline font-medium bg-green-50 px-3 py-1.5 rounded-full border border-green-100 hover:bg-green-100 transition-colors"
                            >
                                {label}
                            </Link>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default NotFound;

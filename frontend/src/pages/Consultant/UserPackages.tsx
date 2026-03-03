import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { ExpertPackage } from '../../types';
import ReportButton from '../../components/Report/ReportButton';
import AvatarCircle from '../../components/Common/AvatarCircle';

// Color gradients for packages without images
const colorGradients = [
  'from-[#2d5016] via-[#4a7c2a] to-[#6ba94a]', // Green
  'from-[#b8860b] via-[#d4a017] to-[#f4d03f]', // Yellow/Gold
  'from-[#2d5016] via-[#5a8c3a] to-[#8ab85a]', // Light Green
  'from-[#8b7500] via-[#b8860b] to-[#d4a017]', // Dark Yellow
];

const getGradient = (id?: string): string => {
  if (!id) return colorGradients[0];
  const hash = id.charCodeAt(0) % colorGradients.length;
  return colorGradients[hash];
};

const UserPackages: React.FC = () => {
    const [packages, setPackages] = useState<ExpertPackage[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
    const { isAuthenticated, user } = useAuth();

    useEffect(() => {
        fetchPackages();
    }, []);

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

    const handleImageError = (packageId: string) => {
        setFailedImages(prev => new Set([...prev, packageId]));
    };

    const filtered = packages.filter(pkg => {
        const q = search.toLowerCase();
        const expert = typeof pkg.expert === 'object' ? pkg.expert : null;
        return (
            pkg.title.toLowerCase().includes(q) ||
            pkg.description.toLowerCase().includes(q) ||
            (expert?.name || '').toLowerCase().includes(q) ||
            (pkg.expertise || []).some(e => e.toLowerCase().includes(q))
        );
    });

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#2d5016]"></div>
            </div>
        );
    }

    return (
        <div className="p-8 max-w-7xl mx-auto">
            {/* Header */}
            <div className="mb-8">
                <h1 className="text-[#2d5016] text-3xl font-bold mb-2">Expert Packages</h1>
                <p className="text-gray-600 mb-4">Browse and purchase consultation packages from our agricultural experts</p>

                {/* Search */}
                <div className="relative max-w-md">
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                        type="text"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Search by name, expert, or expertise..."
                        className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#2d5016]"
                    />
                </div>
            </div>

            {/* Package Grid */}
            {filtered.length === 0 ? (
                <div className="text-center py-16">
                    <svg className="mx-auto w-16 h-16 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                    </svg>
                    <p className="text-gray-500 text-lg">{search ? 'No packages match your search.' : 'No packages available yet.'}</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filtered.map(pkg => {
                        const expert = typeof pkg.expert === 'object' ? pkg.expert : null;
                        const isOwn = isAuthenticated && user && expert && user._id === expert._id;
                        return (
                            <div key={pkg._id} className="bg-white rounded-xl shadow-md overflow-hidden hover:shadow-lg transition-shadow border border-gray-100">
                                {/* Package Image */}
                                <div className="relative w-full h-40">
                                    {pkg.image && !failedImages.has(pkg._id) ? (
                                        <img
                                            src={pkg.image.startsWith('http') ? pkg.image : `http://localhost:5000${pkg.image}`}
                                            alt={pkg.title}
                                            className="w-full h-full object-cover"
                                            onError={() => handleImageError(pkg._id)}
                                        />
                                    ) : (
                                        <div className={`w-full h-full bg-gradient-to-br ${getGradient(pkg._id)} flex items-center justify-center`}>
                                            <span className="text-white text-3xl font-bold opacity-30">{pkg.title.charAt(0).toUpperCase()}</span>
                                        </div>
                                    )}
                                </div>

                                <div className="p-5">
                                    {/* Expert info */}
                                    {expert && (
                                        <div className="flex items-center gap-2 mb-3">
                                            <AvatarCircle avatar={expert.avatar} name={expert.name} size="sm" />
                                            <div>
                                                <p className="text-xs font-semibold text-gray-700">{expert.name}</p>
                                                {expert.organizationName && (
                                                    <p className="text-xs text-gray-400">{expert.organizationName}</p>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    <h3 className="font-bold text-gray-900 text-lg mb-1 line-clamp-1">{pkg.title}</h3>
                                    <p className="text-gray-500 text-sm mb-3 line-clamp-2">{pkg.description}</p>

                                    {/* Expertise tags */}
                                    {pkg.expertise && pkg.expertise.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mb-3">
                                            {pkg.expertise.slice(0, 3).map((skill, i) => (
                                                <span key={i} className="bg-green-100 text-green-800 text-xs px-2 py-0.5 rounded-full">{skill}</span>
                                            ))}
                                            {pkg.expertise.length > 3 && (
                                                <span className="text-xs text-gray-400">+{pkg.expertise.length - 3} more</span>
                                            )}
                                        </div>
                                    )}

                                    {/* Price + Rating row */}
                                    <div className="flex items-center justify-between mb-4">
                                        <div>
                                            <p className="text-xl font-bold text-[#2d5016]">NRS {pkg.finalPrice?.toLocaleString() || pkg.price.toLocaleString()}</p>
                                            <p className="text-xs text-gray-400">{pkg.duration} hour(s) consultation</p>
                                        </div>
                                        <div className="text-right">
                                            {pkg.averageRating !== undefined && pkg.averageRating > 0 ? (
                                                <>
                                                    <div className="flex items-center gap-1">
                                                        <span className="text-yellow-500">★</span>
                                                        <span className="font-semibold text-sm">{pkg.averageRating.toFixed(1)}</span>
                                                    </div>
                                                    <p className="text-xs text-gray-400">{pkg.totalRatings} reviews</p>
                                                </>
                                            ) : (
                                                <p className="text-xs text-gray-400">No reviews yet</p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Actions */}
                                    <div className="flex gap-2 items-center">
                                        <Link
                                            to={`/consultant/hub/package/${pkg._id}`}
                                            className="flex-1 bg-[#2d5016] text-white text-center px-4 py-2 rounded-lg text-sm font-medium no-underline hover:bg-[#4a7c2a] transition-colors"
                                        >
                                            View Details
                                        </Link>
                                        {isOwn && (
                                            <span className="text-xs text-amber-600 bg-amber-50 border border-amber-200 px-2 py-1 rounded">Your package</span>
                                        )}
                                        {expert && !isOwn && (
                                            <ReportButton
                                                referenceType="other"
                                                referenceId={pkg._id}
                                                reportedUser={expert._id}
                                                variant="link"
                                            />
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default UserPackages;

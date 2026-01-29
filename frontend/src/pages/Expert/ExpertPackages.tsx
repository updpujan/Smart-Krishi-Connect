import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import { ExpertPackage } from '../../types';
import ReportButton from '../../components/Report/ReportButton';

const ExpertPackages: React.FC = () => {
    const [packages, setPackages] = useState<ExpertPackage[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchPackages();
    }, []);

    const fetchPackages = async () => {
        try {
            const response = await api.get('/packages');
            if (response.data.success) {
                setPackages(response.data.data.filter((pkg: ExpertPackage) => pkg.isActive !== false));
            }
        } catch (error) {
            console.error('Error fetching packages:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return <div className="text-center py-16 text-gray-600">Loading...</div>;
    }

    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-[#2d5016] text-3xl font-bold mb-2">Job Portal</h1>
                <p className="text-gray-600">Browse all available expert consultation packages</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
                                        {pkg.currency} {pkg.price.toLocaleString()}
                                    </p>
                                    <p className="text-xs text-gray-500">per {pkg.duration} days</p>
                                </div>
                                {pkg.averageRating && pkg.averageRating > 0 && (
                                    <div className="text-right">
                                        <div className="flex items-center gap-1">
                                            <span className="text-yellow-500">★</span>
                                            <span className="font-semibold">{pkg.averageRating.toFixed(1)}</span>
                                        </div>
                                        <p className="text-xs text-gray-500">{pkg.totalRatings} reviews</p>
                                    </div>
                                )}
                            </div>

                            <Link
                                to={`/expert/package/${pkg._id}`}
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

export default ExpertPackages;

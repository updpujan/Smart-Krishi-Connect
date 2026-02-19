import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';
import { useNavigate } from 'react-router-dom';

interface ConsultantData {
    _id: string;
    name: string;
    email: string;
    phone?: string;
    avatar?: string;
    expertise?: string[];
    isActive: boolean;
    warningCount: number;
    blockedFeatures: string[];
    createdAt: string;
    stats: { packages: number; bookings: number; subscriptions: number };
}

interface PackageData {
    _id: string;
    title: string;
    price: number;
    duration: number;
    isActive: boolean;
    averageRating?: number;
    totalRatings?: number;
}

interface BookingData {
    _id: string;
    user: { name: string; email: string };
    package: { title: string };
    selectedDate: string;
    startTime: string;
    endTime: string;
    status: string;
}

const AdminConsultantsPage: React.FC = () => {
    const navigate = useNavigate();
    const [consultants, setConsultants] = useState<ConsultantData[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ total: 0, pages: 1 });
    const [selectedConsultant, setSelectedConsultant] = useState<ConsultantData | null>(null);
    const [packages, setPackages] = useState<PackageData[]>([]);
    const [bookings, setBookings] = useState<BookingData[]>([]);
    const [detailLoading, setDetailLoading] = useState(false);

    const fetchConsultants = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.set('page', page.toString());
            params.set('limit', '20');
            if (search) params.set('search', search);

            const res = await api.get(`/admin/consultants-manage?${params.toString()}`);
            if (res.data.success) {
                setConsultants(res.data.data.consultants);
                setPagination(res.data.data.pagination);
            }
        } catch (err) { console.error('Error fetching consultants:', err); }
        finally { setLoading(false); }
    }, [page, search]);

    useEffect(() => { fetchConsultants(); }, [fetchConsultants]);
    useEffect(() => { setPage(1); }, [search]);

    const openConsultantDetail = async (consultant: ConsultantData) => {
        setSelectedConsultant(consultant);
        setDetailLoading(true);
        try {
            const res = await api.get(`/admin/consultants-manage/${consultant._id}`);
            if (res.data.success) {
                setSelectedConsultant({ ...res.data.data.consultant, stats: consultant.stats });
                setPackages(res.data.data.packages);
                setBookings(res.data.data.bookings);
            }
        } catch (err) { console.error('Error fetching consultant detail:', err); }
        finally { setDetailLoading(false); }
    };

    return (
        <div className="p-6 min-h-full">
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-800">Consultant Management</h1>
                <p className="text-gray-500 text-sm mt-1">View all consultants/experts, their packages, bookings, and activity</p>
            </div>

            {/* Search */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
                <div className="relative max-w-md">
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input type="text" placeholder="Search consultants..." value={search} onChange={e => setSearch(e.target.value)} className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30 focus:border-[#2d5016]" />
                </div>
            </div>

            {/* Consultants Table */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-20 text-gray-500">Loading consultants...</div>
                ) : consultants.length === 0 ? (
                    <div className="flex items-center justify-center py-20 text-gray-500">No consultants found</div>
                ) : (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-200">
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Consultant</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Email</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Expertise</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Packages</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Bookings</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Subscriptions</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {consultants.map(c => (
                                        <tr key={c._id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer" onClick={() => openConsultantDetail(c)}>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-8 h-8 rounded-full bg-[#2d5016]/10 flex items-center justify-center text-[#2d5016] font-bold text-xs">
                                                        {c.avatar ? <img src={c.avatar} alt="" className="w-8 h-8 rounded-full object-cover" /> : c.name.charAt(0).toUpperCase()}
                                                    </div>
                                                    <span className="font-medium text-gray-800">{c.name}</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-gray-600">{c.email}</td>
                                            <td className="px-4 py-3">
                                                <div className="flex gap-1 flex-wrap max-w-[180px]">
                                                    {c.expertise?.slice(0, 2).map(e => (
                                                        <span key={e} className="px-1.5 py-0.5 bg-purple-50 text-purple-700 rounded text-[10px]">{e}</span>
                                                    ))}
                                                    {(c.expertise?.length || 0) > 2 && <span className="text-gray-400 text-[10px]">+{(c.expertise?.length || 0) - 2}</span>}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-gray-600">{c.stats.packages}</td>
                                            <td className="px-4 py-3 text-gray-600">{c.stats.bookings}</td>
                                            <td className="px-4 py-3 text-gray-600">{c.stats.subscriptions}</td>
                                            <td className="px-4 py-3">
                                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${c.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                                    {c.isActive ? 'Active' : 'Inactive'}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-gray-50">
                            <span className="text-xs text-gray-500">Showing {(page - 1) * 20 + 1} to {Math.min(page * 20, pagination.total)} of {pagination.total}</span>
                            <div className="flex gap-1">
                                <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1 text-xs rounded border disabled:opacity-40 hover:bg-gray-100">Prev</button>
                                <span className="px-3 py-1 text-xs text-gray-600">Page {page} of {pagination.pages}</span>
                                <button disabled={page >= pagination.pages} onClick={() => setPage(p => p + 1)} className="px-3 py-1 text-xs rounded border disabled:opacity-40 hover:bg-gray-100">Next</button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Consultant Detail Modal */}
            {selectedConsultant && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => { setSelectedConsultant(null); setPackages([]); setBookings([]); }}>
                    <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between rounded-t-2xl">
                            <h2 className="text-lg font-bold text-gray-800">Consultant Details</h2>
                            <button onClick={() => { setSelectedConsultant(null); setPackages([]); setBookings([]); }} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
                        </div>
                        {detailLoading ? (
                            <div className="p-10 text-center text-gray-500">Loading...</div>
                        ) : (
                            <div className="p-6 space-y-6">
                                {/* Profile */}
                                <div className="flex items-start gap-4">
                                    <div className="w-14 h-14 rounded-full bg-[#2d5016]/10 flex items-center justify-center text-[#2d5016] font-bold text-lg flex-shrink-0">
                                        {selectedConsultant.avatar ? <img src={selectedConsultant.avatar} alt="" className="w-14 h-14 rounded-full object-cover" /> : selectedConsultant.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-bold text-gray-800">{selectedConsultant.name}</h3>
                                        <p className="text-gray-500 text-sm">{selectedConsultant.email}</p>
                                        <div className="flex flex-wrap gap-1 mt-1">
                                            {selectedConsultant.expertise?.map(e => (
                                                <span key={e} className="px-2 py-0.5 bg-purple-50 text-purple-700 rounded text-xs">{e}</span>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Stats */}
                                <div className="grid grid-cols-3 gap-3">
                                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                                        <div className="text-lg font-bold text-blue-600">{selectedConsultant.stats?.packages || packages.length}</div>
                                        <div className="text-[10px] text-gray-500">Packages</div>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                                        <div className="text-lg font-bold text-green-600">{selectedConsultant.stats?.bookings || bookings.length}</div>
                                        <div className="text-[10px] text-gray-500">Bookings</div>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                                        <div className="text-lg font-bold text-indigo-600">{selectedConsultant.stats?.subscriptions || 0}</div>
                                        <div className="text-[10px] text-gray-500">Subscriptions</div>
                                    </div>
                                </div>

                                {/* Packages */}
                                {packages.length > 0 && (
                                    <div>
                                        <h4 className="text-sm font-semibold text-gray-700 mb-2">Packages ({packages.length})</h4>
                                        <div className="space-y-2">
                                            {packages.map(pkg => (
                                                <div key={pkg._id} className="flex items-center justify-between p-2 bg-gray-50 rounded text-xs">
                                                    <div>
                                                        <span className="font-medium">{pkg.title}</span>
                                                        <span className="text-gray-400 ml-2">NRS {pkg.price} / {pkg.duration}hr</span>
                                                    </div>
                                                    <div className="flex gap-2 items-center">
                                                        {pkg.averageRating !== undefined && <span className="text-gray-500">⭐ {pkg.averageRating.toFixed(1)}</span>}
                                                        <span className={`px-2 py-0.5 rounded ${pkg.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                                            {pkg.isActive ? 'Active' : 'Inactive'}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Recent Bookings */}
                                {bookings.length > 0 && (
                                    <div>
                                        <h4 className="text-sm font-semibold text-gray-700 mb-2">Recent Bookings</h4>
                                        <div className="space-y-2 max-h-48 overflow-y-auto">
                                            {bookings.map(bk => (
                                                <div key={bk._id} className="flex items-center justify-between p-2 bg-gray-50 rounded text-xs">
                                                    <div>
                                                        <span className="font-medium">{bk.user?.name || '—'}</span>
                                                        <span className="text-gray-400 ml-2">{bk.package?.title || '—'}</span>
                                                    </div>
                                                    <div className="flex gap-2 items-center">
                                                        <span className="text-gray-500">{new Date(bk.selectedDate).toLocaleDateString()} {bk.startTime}-{bk.endTime}</span>
                                                        <span className={`px-2 py-0.5 rounded capitalize ${bk.status === 'confirmed' ? 'bg-blue-100 text-blue-700' : bk.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                                            {bk.status}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Link to User Management */}
                                <div className="pt-2 border-t border-gray-200">
                                    <button
                                        onClick={() => { setSelectedConsultant(null); navigate('/admin/users'); }}
                                        className="px-3 py-2 bg-[#2d5016] text-white rounded-lg text-xs font-medium hover:bg-[#1a3a0a] transition-colors"
                                    >
                                        👤 View Full User Profile & Moderate
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminConsultantsPage;

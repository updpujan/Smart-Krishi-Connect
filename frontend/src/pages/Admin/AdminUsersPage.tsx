import React, { useState, useEffect, useCallback } from 'react';
import api from '../../utils/api';

interface ModerationEntry {
    action: string;
    reason: string;
    details?: string;
    date: string;
}

interface UserData {
    _id: string;
    name: string;
    email: string;
    phone?: string;
    address?: string;
    role: string;
    roles: string[];
    isActive: boolean;
    isVerified: boolean;
    isPremium: boolean;
    avatar?: string;
    organizationName?: string;
    expertise?: string[];
    warningCount: number;
    blockedFeatures: string[];
    suspendedUntil?: string;
    moderationHistory: ModerationEntry[];
    createdAt: string;
}

interface UserStats {
    products: number;
    jobs: number;
    forumPosts: number;
    orders: number;
    reportsAgainst: number;
}

const AdminUsersPage: React.FC = () => {
    const [users, setUsers] = useState<UserData[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ total: 0, pages: 1 });
    const [selectedUser, setSelectedUser] = useState<UserData | null>(null);
    const [userStats, setUserStats] = useState<UserStats | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [showModerateModal, setShowModerateModal] = useState(false);
    const [moderateAction, setModerateAction] = useState('');
    const [moderateReason, setModerateReason] = useState('');
    const [moderateDetails, setModerateDetails] = useState('');
    const [moderateDuration, setModerateDuration] = useState('7');
    const [actionLoading, setActionLoading] = useState(false);

    const fetchUsers = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.set('page', page.toString());
            params.set('limit', '20');
            if (search) params.set('search', search);
            if (roleFilter) params.set('role', roleFilter);
            if (statusFilter) params.set('status', statusFilter);

            const res = await api.get(`/admin/users?${params.toString()}`);
            if (res.data.success) {
                setUsers(res.data.data.users);
                setPagination(res.data.data.pagination);
            }
        } catch (err) {
            console.error('Error fetching users:', err);
        } finally {
            setLoading(false);
        }
    }, [page, search, roleFilter, statusFilter]);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    useEffect(() => { setPage(1); }, [search, roleFilter, statusFilter]);

    const openUserDetail = async (user: UserData) => {
        setSelectedUser(user);
        setDetailLoading(true);
        try {
            const res = await api.get(`/admin/users/${user._id}`);
            if (res.data.success) {
                setSelectedUser(res.data.data.user);
                setUserStats(res.data.data.stats);
            }
        } catch (err) {
            console.error('Error fetching user detail:', err);
        } finally {
            setDetailLoading(false);
        }
    };

    const handleModerate = async () => {
        if (!selectedUser || !moderateAction || !moderateReason) return;
        setActionLoading(true);
        try {
            await api.put(`/admin/users/${selectedUser._id}/moderate`, {
                action: moderateAction,
                reason: moderateReason,
                details: moderateDetails,
                duration: moderateDuration,
            });
            setShowModerateModal(false);
            setModerateAction('');
            setModerateReason('');
            setModerateDetails('');
            // Refresh user detail
            const res = await api.get(`/admin/users/${selectedUser._id}`);
            if (res.data.success) {
                setSelectedUser(res.data.data.user);
                setUserStats(res.data.data.stats);
            }
            fetchUsers();
        } catch (err) {
            console.error('Error moderating user:', err);
        } finally {
            setActionLoading(false);
        }
    };

    const getUserStatus = (user: UserData) => {
        if (!user.isActive) return { label: 'Banned', color: 'bg-red-100 text-red-700' };
        if (user.suspendedUntil && new Date(user.suspendedUntil) > new Date()) return { label: 'Suspended', color: 'bg-orange-100 text-orange-700' };
        return { label: 'Active', color: 'bg-green-100 text-green-700' };
    };

    const featuresList = ['marketplace', 'forum', 'jobs', 'consultant', 'chat', 'farm_dashboard'];

    return (
        <div className="p-6 min-h-full">
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-800">User Management</h1>
                <p className="text-gray-500 text-sm mt-1">Manage all users, view details, and perform moderation actions</p>
            </div>

            {/* Search & Filters */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
                <div className="flex flex-wrap gap-3">
                    <div className="flex-1 min-w-[240px]">
                        <div className="relative">
                            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input
                                type="text"
                                placeholder="Search by name or email..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30 focus:border-[#2d5016]"
                            />
                        </div>
                    </div>
                    <select
                        value={roleFilter}
                        onChange={e => setRoleFilter(e.target.value)}
                        className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30"
                    >
                        <option value="">All Roles</option>
                        <option value="farmer">Farmer</option>
                        <option value="organization">Organization</option>
                        <option value="expert">Expert</option>
                    </select>
                    <select
                        value={statusFilter}
                        onChange={e => setStatusFilter(e.target.value)}
                        className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30"
                    >
                        <option value="">All Status</option>
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                        <option value="banned">Banned</option>
                    </select>
                </div>
            </div>

            {/* Users Table */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-20 text-gray-500">Loading users...</div>
                ) : users.length === 0 ? (
                    <div className="flex items-center justify-center py-20 text-gray-500">No users found</div>
                ) : (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-gray-50 border-b border-gray-200">
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">User</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Email</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Roles</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Status</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Warnings</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Joined</th>
                                        <th className="text-left px-4 py-3 font-semibold text-gray-600">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.map(user => {
                                        const status = getUserStatus(user);
                                        return (
                                            <tr key={user._id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors cursor-pointer" onClick={() => openUserDetail(user)}>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-8 h-8 rounded-full bg-[#2d5016]/10 flex items-center justify-center text-[#2d5016] font-semibold text-xs">
                                                            {user.avatar ? <img src={user.avatar} alt="" className="w-8 h-8 rounded-full object-cover" /> : user.name.charAt(0).toUpperCase()}
                                                        </div>
                                                        <span className="font-medium text-gray-800">{user.name}</span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-gray-600">{user.email}</td>
                                                <td className="px-4 py-3">
                                                    <div className="flex gap-1 flex-wrap">
                                                        {user.roles.length > 0 ? user.roles.map(r => (
                                                            <span key={r} className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs capitalize">{r}</span>
                                                        )) : <span className="text-gray-400 text-xs">No roles</span>}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${status.color}`}>{status.label}</span>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className={`font-medium ${user.warningCount > 0 ? 'text-orange-600' : 'text-gray-400'}`}>
                                                        {user.warningCount || 0}
                                                    </span>
                                                    {user.warningCount >= 4 && <span className="ml-1 text-red-500 text-xs">⚠</span>}
                                                </td>
                                                <td className="px-4 py-3 text-gray-500 text-xs">{new Date(user.createdAt).toLocaleDateString()}</td>
                                                <td className="px-4 py-3">
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); openUserDetail(user); }}
                                                        className="text-[#2d5016] hover:text-[#1a3a0a] text-xs font-medium"
                                                    >
                                                        View
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination */}
                        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-gray-50">
                            <span className="text-xs text-gray-500">
                                Showing {(page - 1) * 20 + 1} to {Math.min(page * 20, pagination.total)} of {pagination.total}
                            </span>
                            <div className="flex gap-1">
                                <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1 text-xs rounded border disabled:opacity-40 hover:bg-gray-100">Prev</button>
                                <span className="px-3 py-1 text-xs text-gray-600">Page {page} of {pagination.pages}</span>
                                <button disabled={page >= pagination.pages} onClick={() => setPage(p => p + 1)} className="px-3 py-1 text-xs rounded border disabled:opacity-40 hover:bg-gray-100">Next</button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* User Detail Modal */}
            {selectedUser && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => { setSelectedUser(null); setUserStats(null); }}>
                    <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between rounded-t-2xl">
                            <h2 className="text-lg font-bold text-gray-800">User Details</h2>
                            <button onClick={() => { setSelectedUser(null); setUserStats(null); }} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
                        </div>

                        {detailLoading ? (
                            <div className="p-10 text-center text-gray-500">Loading...</div>
                        ) : (
                            <div className="p-6 space-y-6">
                                {/* Profile Section */}
                                <div className="flex items-start gap-4">
                                    <div className="w-16 h-16 rounded-full bg-[#2d5016]/10 flex items-center justify-center text-[#2d5016] font-bold text-xl flex-shrink-0">
                                        {selectedUser.avatar ? <img src={selectedUser.avatar} alt="" className="w-16 h-16 rounded-full object-cover" /> : selectedUser.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="text-xl font-bold text-gray-800">{selectedUser.name}</h3>
                                        <p className="text-gray-500">{selectedUser.email}</p>
                                        <div className="flex flex-wrap gap-2 mt-2">
                                            {selectedUser.roles.map(r => (
                                                <span key={r} className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs capitalize">{r}</span>
                                            ))}
                                            {(() => { const s = getUserStatus(selectedUser); return <span className={`px-2 py-0.5 rounded text-xs font-medium ${s.color}`}>{s.label}</span>; })()}
                                            {selectedUser.isPremium && <span className="px-2 py-0.5 bg-yellow-50 text-yellow-700 rounded text-xs">Premium</span>}
                                        </div>
                                    </div>
                                </div>

                                {/* Info Grid */}
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <div className="text-xs text-gray-500">Phone</div>
                                        <div className="text-sm font-medium">{selectedUser.phone || '—'}</div>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <div className="text-xs text-gray-500">Address</div>
                                        <div className="text-sm font-medium">{selectedUser.address || '—'}</div>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <div className="text-xs text-gray-500">Warnings</div>
                                        <div className={`text-sm font-bold ${(selectedUser.warningCount || 0) >= 4 ? 'text-red-600' : (selectedUser.warningCount || 0) > 0 ? 'text-orange-600' : 'text-gray-600'}`}>
                                            {selectedUser.warningCount || 0} / 5
                                        </div>
                                    </div>
                                    <div className="bg-gray-50 rounded-lg p-3">
                                        <div className="text-xs text-gray-500">Joined</div>
                                        <div className="text-sm font-medium">{new Date(selectedUser.createdAt).toLocaleDateString()}</div>
                                    </div>
                                </div>

                                {/* Blocked Features */}
                                {selectedUser.blockedFeatures.length > 0 && (
                                    <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                                        <div className="text-xs font-semibold text-red-600 mb-1">Blocked Features</div>
                                        <div className="flex flex-wrap gap-1">
                                            {selectedUser.blockedFeatures.map(f => (
                                                <span key={f} className="px-2 py-0.5 bg-red-100 text-red-700 rounded text-xs capitalize">{f.replace('_', ' ')}</span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Suspension */}
                                {selectedUser.suspendedUntil && new Date(selectedUser.suspendedUntil) > new Date() && (
                                    <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
                                        <div className="text-xs font-semibold text-orange-600">Suspended Until</div>
                                        <div className="text-sm font-medium text-orange-700">{new Date(selectedUser.suspendedUntil).toLocaleString()}</div>
                                    </div>
                                )}

                                {/* Related Stats */}
                                {userStats && (
                                    <div>
                                        <h4 className="text-sm font-semibold text-gray-700 mb-2">Related Activity</h4>
                                        <div className="grid grid-cols-5 gap-2">
                                            {[
                                                { label: 'Products', value: userStats.products, color: 'text-blue-600' },
                                                { label: 'Jobs', value: userStats.jobs, color: 'text-green-600' },
                                                { label: 'Forum Posts', value: userStats.forumPosts, color: 'text-purple-600' },
                                                { label: 'Orders', value: userStats.orders, color: 'text-indigo-600' },
                                                { label: 'Reports Against', value: userStats.reportsAgainst, color: 'text-red-600' },
                                            ].map(s => (
                                                <div key={s.label} className="bg-gray-50 rounded-lg p-2 text-center">
                                                    <div className={`text-lg font-bold ${s.color}`}>{s.value}</div>
                                                    <div className="text-[10px] text-gray-500">{s.label}</div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Moderation History */}
                                {selectedUser.moderationHistory && selectedUser.moderationHistory.length > 0 && (
                                    <div>
                                        <h4 className="text-sm font-semibold text-gray-700 mb-2">Moderation History</h4>
                                        <div className="space-y-2 max-h-48 overflow-y-auto">
                                            {selectedUser.moderationHistory.slice().reverse().map((entry, i) => (
                                                <div key={i} className="flex items-start gap-2 text-xs p-2 bg-gray-50 rounded">
                                                    <span className={`px-1.5 py-0.5 rounded font-medium capitalize flex-shrink-0 ${entry.action.includes('ban') ? 'bg-red-100 text-red-700' :
                                                            entry.action.includes('suspend') ? 'bg-orange-100 text-orange-700' :
                                                                entry.action.includes('warning') ? 'bg-yellow-100 text-yellow-700' :
                                                                    'bg-blue-100 text-blue-700'
                                                        }`}>{entry.action.replace('_', ' ')}</span>
                                                    <span className="text-gray-600 flex-1">{entry.reason}</span>
                                                    <span className="text-gray-400 flex-shrink-0">{new Date(entry.date).toLocaleDateString()}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Action Buttons */}
                                <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-200">
                                    <button onClick={() => { setModerateAction('warning'); setShowModerateModal(true); }} className="px-3 py-2 bg-yellow-500 text-white rounded-lg text-xs font-medium hover:bg-yellow-600 transition-colors">
                                        ⚠ Issue Warning
                                    </button>
                                    <button onClick={() => { setModerateAction('block_feature'); setShowModerateModal(true); }} className="px-3 py-2 bg-orange-500 text-white rounded-lg text-xs font-medium hover:bg-orange-600 transition-colors">
                                        🚫 Block Feature
                                    </button>
                                    <button onClick={() => { setModerateAction('suspend'); setShowModerateModal(true); }} className="px-3 py-2 bg-orange-600 text-white rounded-lg text-xs font-medium hover:bg-orange-700 transition-colors">
                                        ⏸ Suspend
                                    </button>
                                    {!selectedUser.isActive ? (
                                        <button onClick={() => { setModerateAction('unban'); setShowModerateModal(true); }} className="px-3 py-2 bg-green-500 text-white rounded-lg text-xs font-medium hover:bg-green-600 transition-colors">
                                            ✅ Unban
                                        </button>
                                    ) : (
                                        <button onClick={() => { setModerateAction('ban'); setShowModerateModal(true); }} className="px-3 py-2 bg-red-600 text-white rounded-lg text-xs font-medium hover:bg-red-700 transition-colors">
                                            🔒 Permanent Ban
                                        </button>
                                    )}
                                    {selectedUser.suspendedUntil && new Date(selectedUser.suspendedUntil) > new Date() && (
                                        <button onClick={() => { setModerateAction('unsuspend'); setShowModerateModal(true); }} className="px-3 py-2 bg-green-500 text-white rounded-lg text-xs font-medium hover:bg-green-600 transition-colors">
                                            ▶ Unsuspend
                                        </button>
                                    )}
                                    {selectedUser.blockedFeatures.length > 0 && (
                                        <button onClick={() => { setModerateAction('unblock_feature'); setShowModerateModal(true); }} className="px-3 py-2 bg-blue-500 text-white rounded-lg text-xs font-medium hover:bg-blue-600 transition-colors">
                                            🔓 Unblock Feature
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Moderation Action Modal */}
            {showModerateModal && (
                <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4" onClick={() => setShowModerateModal(false)}>
                    <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6" onClick={e => e.stopPropagation()}>
                        <h3 className="text-lg font-bold text-gray-800 mb-4 capitalize">{moderateAction.replace('_', ' ')} User</h3>

                        <div className="space-y-3">
                            <div>
                                <label className="text-xs font-medium text-gray-600">Reason *</label>
                                <textarea
                                    value={moderateReason}
                                    onChange={e => setModerateReason(e.target.value)}
                                    placeholder="Provide a reason for this action..."
                                    className="w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30 resize-none"
                                    rows={3}
                                />
                            </div>

                            {moderateAction === 'block_feature' && (
                                <div>
                                    <label className="text-xs font-medium text-gray-600">Select Feature to Block</label>
                                    <select value={moderateDetails} onChange={e => setModerateDetails(e.target.value)} className="w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm">
                                        <option value="">Select feature...</option>
                                        {featuresList.map(f => (
                                            <option key={f} value={f}>{f.replace('_', ' ')}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {moderateAction === 'unblock_feature' && selectedUser && (
                                <div>
                                    <label className="text-xs font-medium text-gray-600">Select Feature to Unblock</label>
                                    <select value={moderateDetails} onChange={e => setModerateDetails(e.target.value)} className="w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm">
                                        <option value="">Select feature...</option>
                                        {selectedUser.blockedFeatures.map(f => (
                                            <option key={f} value={f}>{f.replace('_', ' ')}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {moderateAction === 'suspend' && (
                                <div>
                                    <label className="text-xs font-medium text-gray-600">Duration (days)</label>
                                    <input
                                        type="number"
                                        value={moderateDuration}
                                        onChange={e => setModerateDuration(e.target.value)}
                                        min="1"
                                        max="365"
                                        className="w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm"
                                    />
                                </div>
                            )}
                        </div>

                        <div className="flex gap-2 mt-5">
                            <button
                                onClick={handleModerate}
                                disabled={actionLoading || !moderateReason}
                                className="flex-1 py-2 bg-[#2d5016] text-white rounded-lg text-sm font-medium hover:bg-[#1a3a0a] disabled:opacity-50 transition-colors"
                            >
                                {actionLoading ? 'Processing...' : 'Confirm'}
                            </button>
                            <button onClick={() => setShowModerateModal(false)} className="px-4 py-2 border border-gray-200 rounded-lg text-sm hover:bg-gray-50">
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminUsersPage;

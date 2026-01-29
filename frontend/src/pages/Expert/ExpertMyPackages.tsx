import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { ExpertPackage, Subscription } from '../../types';

interface PackageWithSubscribers extends ExpertPackage {
    subscribers: Subscription[];
}

const ExpertMyPackages: React.FC = () => {
    const [packages, setPackages] = useState<PackageWithSubscribers[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [editingPackage, setEditingPackage] = useState<ExpertPackage | null>(null);
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        price: '',
        currency: 'NPR',
        duration: '30',
        expertise: [] as string[],
    });
    const [expertiseInput, setExpertiseInput] = useState('');
    const [saving, setSaving] = useState(false);
    const { user } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        fetchMyPackages();
    }, []);

    const fetchMyPackages = async () => {
        try {
            if (user?._id) {
                const response = await api.get(`/packages/expert/${user._id}`);
                if (response.data.success && response.data.data) {
                    const pkgs = Array.isArray(response.data.data) ? response.data.data : [response.data.data];

                    const packagesWithSubscribers = await Promise.all(
                        pkgs.map(async (pkg: ExpertPackage) => {
                            try {
                                const subsResponse = await api.get(`/subscriptions/package/${pkg._id}`);
                                return { ...pkg, subscribers: subsResponse.data.success ? subsResponse.data.data : [] };
                            } catch {
                                return { ...pkg, subscribers: [] };
                            }
                        })
                    );
                    setPackages(packagesWithSubscribers);
                }
            }
        } catch (error: any) {
            if (error.response?.status !== 404) console.error('Error fetching packages:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleToggleActive = async (packageId: string, currentStatus: boolean) => {
        try {
            await api.put(`/packages/${packageId}`, { isActive: !currentStatus });
            fetchMyPackages();
        } catch (error) {
            alert('Failed to update package status');
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const packageData = { ...formData, price: parseFloat(formData.price), duration: parseInt(formData.duration) };
            if (editingPackage) {
                await api.put(`/packages/${editingPackage._id}`, packageData);
            } else {
                await api.post('/packages', packageData);
            }
            setShowCreateForm(false);
            setEditingPackage(null);
            setFormData({ title: '', description: '', price: '', currency: 'NPR', duration: '30', expertise: [] });
            fetchMyPackages();
        } catch (error: any) {
            alert(error.response?.data?.message || 'Failed to save package');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (packageId: string) => {
        if (!window.confirm('Delete this package?')) return;
        try {
            await api.delete(`/packages/${packageId}`);
            fetchMyPackages();
        } catch (error: any) {
            alert(error.response?.data?.message || 'Failed to delete');
        }
    };

    const handleEdit = (pkg: ExpertPackage) => {
        setEditingPackage(pkg);
        setFormData({ title: pkg.title, description: pkg.description, price: pkg.price.toString(), currency: pkg.currency, duration: pkg.duration.toString(), expertise: pkg.expertise || [] });
        setShowCreateForm(true);
    };

    const handleAddExpertise = () => {
        if (expertiseInput.trim() && !formData.expertise.includes(expertiseInput.trim())) {
            setFormData({ ...formData, expertise: [...formData.expertise, expertiseInput.trim()] });
            setExpertiseInput('');
        }
    };

    const getUserName = (user: any) => (typeof user === 'object' && user) ? (user.organizationName || user.name || 'Unknown') : 'Unknown';

    const isSubscriptionActive = (sub: Subscription) => {
        const endDate = new Date(sub.endDate);
        return sub.isActive && sub.paymentStatus === 'completed' && endDate > new Date();
    };

    if (loading) return <div className="text-center py-16 text-gray-600">Loading...</div>;

    return (
        <div className="p-8">
            <div className="flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-[#2d5016] text-3xl font-bold mb-2">My Packages</h1>
                    <p className="text-gray-600">Manage your consultation packages ({packages.length}/5)</p>
                </div>
                {packages.length < 5 && (
                    <button onClick={() => { setEditingPackage(null); setFormData({ title: '', description: '', price: '', currency: 'NPR', duration: '30', expertise: [] }); setShowCreateForm(true); }}
                        className="bg-[#2d5016] text-white px-6 py-3 rounded hover:bg-[#4a7c2a]">+ Create Package</button>
                )}
            </div>

            {/* Create/Edit Modal */}
            {showCreateForm && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
                        <h2 className="text-2xl font-bold mb-4">{editingPackage ? 'Edit Package' : 'Create Package'}</h2>
                        <form onSubmit={handleSubmit}>
                            <div className="mb-4">
                                <label className="block text-gray-700 font-medium mb-2">Title *</label>
                                <input type="text" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 rounded" required />
                            </div>
                            <div className="mb-4">
                                <label className="block text-gray-700 font-medium mb-2">Description *</label>
                                <textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 rounded" rows={4} required />
                            </div>
                            <div className="grid grid-cols-3 gap-4 mb-4">
                                <div>
                                    <label className="block text-gray-700 font-medium mb-2">Price *</label>
                                    <input type="number" value={formData.price} onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 rounded" min="0" required />
                                </div>
                                <div>
                                    <label className="block text-gray-700 font-medium mb-2">Currency</label>
                                    <select value={formData.currency} onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 rounded">
                                        <option value="NPR">NPR</option>
                                        <option value="USD">USD</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-gray-700 font-medium mb-2">Duration (days)</label>
                                    <input type="number" value={formData.duration} onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 rounded" min="1" required />
                                </div>
                            </div>
                            <div className="mb-4">
                                <label className="block text-gray-700 font-medium mb-2">Expertise</label>
                                <div className="flex gap-2 mb-2">
                                    <input type="text" value={expertiseInput} onChange={(e) => setExpertiseInput(e.target.value)}
                                        onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddExpertise())} placeholder="Add expertise"
                                        className="flex-1 px-4 py-2 border border-gray-300 rounded" />
                                    <button type="button" onClick={handleAddExpertise} className="bg-[#2d5016] text-white px-4 py-2 rounded">Add</button>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {formData.expertise.map((skill, i) => (
                                        <span key={i} className="bg-green-100 text-green-800 px-3 py-1 rounded text-sm flex items-center gap-2">
                                            {skill}
                                            <button type="button" onClick={() => setFormData({ ...formData, expertise: formData.expertise.filter((_, idx) => idx !== i) })} className="hover:text-red-600">×</button>
                                        </span>
                                    ))}
                                </div>
                            </div>
                            <div className="flex gap-4 justify-end">
                                <button type="button" onClick={() => { setShowCreateForm(false); setEditingPackage(null); }} className="bg-gray-300 text-gray-700 px-6 py-2 rounded">Cancel</button>
                                <button type="submit" disabled={saving} className="bg-[#2d5016] text-white px-6 py-2 rounded disabled:opacity-50">{saving ? 'Saving...' : (editingPackage ? 'Update' : 'Create')}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Packages */}
            {packages.length === 0 ? (
                <div className="bg-white rounded-lg shadow-md p-8 text-center">
                    <h3 className="text-xl font-semibold text-gray-700 mb-2">No Packages Yet</h3>
                    <p className="text-gray-500 mb-4">Create your first package to start receiving subscribers.</p>
                    <button onClick={() => setShowCreateForm(true)} className="bg-[#2d5016] text-white px-6 py-2 rounded">Create Package</button>
                </div>
            ) : (
                <div className="space-y-6">
                    {packages.map((pkg) => (
                        <div key={pkg._id} className="bg-white rounded-lg shadow-md overflow-hidden">
                            <div className="p-6 border-b border-gray-100">
                                <div className="flex justify-between items-start">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-3 mb-2">
                                            <h3 className="text-xl font-bold text-[#2d5016]">{pkg.title}</h3>
                                            <span className={`px-3 py-1 rounded-full text-xs font-medium ${pkg.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                                {pkg.isActive ? 'Active' : 'Inactive'}
                                            </span>
                                        </div>
                                        <p className="text-gray-600 text-sm mb-2">{pkg.description}</p>
                                        <div className="flex items-center gap-4 text-sm">
                                            <span className="font-semibold text-[#2d5016]">{pkg.currency} {pkg.price.toLocaleString()}</span>
                                            <span className="text-gray-500">Duration: {pkg.duration} days</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button onClick={() => handleToggleActive(pkg._id, pkg.isActive)}
                                            className={`px-4 py-2 rounded text-sm font-medium ${pkg.isActive ? 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200' : 'bg-green-100 text-green-800 hover:bg-green-200'}`}>
                                            {pkg.isActive ? 'Disable' : 'Enable'}
                                        </button>
                                        <button onClick={() => handleEdit(pkg)} className="bg-blue-500 text-white px-4 py-2 rounded text-sm hover:bg-blue-600">Edit</button>
                                        <button onClick={() => handleDelete(pkg._id)} className="bg-red-500 text-white px-4 py-2 rounded text-sm hover:bg-red-600">Delete</button>
                                    </div>
                                </div>
                            </div>
                            <div className="p-6 bg-gray-50">
                                <h4 className="font-semibold text-gray-700 mb-4">Subscribers ({pkg.subscribers?.length || 0})</h4>
                                {pkg.subscribers && pkg.subscribers.length > 0 ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {pkg.subscribers.map((sub) => {
                                            const subscriber = typeof sub.user === 'object' ? sub.user : null;
                                            return (
                                                <div key={sub._id} className="bg-white p-4 rounded-lg border border-gray-200 flex items-center justify-between">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 rounded-full bg-[#2d5016] text-white flex items-center justify-center font-semibold">
                                                            {getUserName(subscriber).charAt(0).toUpperCase()}
                                                        </div>
                                                        <div>
                                                            <p className="font-medium text-gray-800">{getUserName(subscriber)}</p>
                                                            <p className={`text-xs ${isSubscriptionActive(sub) ? 'text-green-600' : 'text-red-600'}`}>
                                                                {isSubscriptionActive(sub) ? 'Active' : 'Expired'}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <button onClick={() => navigate('/expert/messages')} className="bg-[#2d5016] text-white px-3 py-1.5 rounded text-sm hover:bg-[#4a7c2a] flex items-center gap-1">
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                                                        </svg>
                                                        Message
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <p className="text-gray-500 text-sm">No subscribers yet</p>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default ExpertMyPackages;

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { ExpertPackage, Booking } from '../../types';
import AvatarCircle from '../../components/Common/AvatarCircle';
import { getEffectiveMeetingStatus, getEffectiveMeetingStatusLabel } from '../../utils/meetingStatus';
import { showAlertToast } from '@/lib/feedback';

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

interface PackageWithBookings extends ExpertPackage {
    bookings: Booking[];
}

const ExpertMyPackages: React.FC = () => {
    const [packages, setPackages] = useState<PackageWithBookings[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [editingPackage, setEditingPackage] = useState<ExpertPackage | null>(null);
    const [durationOptions, setDurationOptions] = useState<number[]>([]);
    const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        price: '',
        duration: '',
        expertise: [] as string[],
        customFields: [] as { topic: string; description: string }[],
        image: null as File | null,
        imagePreview: '' as string,
    });
    const [expertiseInput, setExpertiseInput] = useState('');
    const [customFieldInput, setCustomFieldInput] = useState({ topic: '', description: '' });
    const [saving, setSaving] = useState(false);
    const [expandedReviews, setExpandedReviews] = useState<string | null>(null);
    const [confirmDialog, setConfirmDialog] = useState<{ open: boolean; type: 'disable' | 'enable' | 'delete'; packageId: string; packageTitle: string } | null>(null);
    const { user } = useAuth();
    const navigate = useNavigate();


    useEffect(() => {
        fetchMyPackages();
        fetchDurationOptions();
    }, []);

    const fetchMyPackages = async () => {
        try {
            if (user?._id) {
                const response = await api.get(`/packages/expert/${user._id}`);
                if (response.data.success && response.data.data) {
                    const pkgs = Array.isArray(response.data.data) ? response.data.data : [response.data.data];
                    // Fetch expert's bookings once (not per-package)
                    let allBookings: Booking[] = [];
                    try {
                        const bookingsRes = await api.get('/bookings/expert/meetings');
                        if (bookingsRes.data.success) {
                            const bData = bookingsRes.data.data;
                            if (Array.isArray(bData)) {
                                allBookings = bData;
                            } else if (bData.upcoming || bData.past) {
                                allBookings = [...(bData.upcoming || []), ...(bData.past || [])];
                            }
                        }
                    } catch {
                        // Bookings endpoint might fail, that's ok
                    }
                    const packagesWithBookings = pkgs.map((pkg: ExpertPackage) => {
                        const pkgBookings = allBookings.filter((b: Booking) =>
                            typeof b.package === 'object' ? b.package._id === pkg._id : b.package === pkg._id
                        );
                        return { ...pkg, bookings: pkgBookings };
                    });
                    setPackages(packagesWithBookings);
                }
            }
        } catch (error: any) {
            if (error.response?.status !== 404) console.error('Error fetching packages:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchDurationOptions = async () => {
        try {
            if (user?._id) {
                const response = await api.get(`/packages/duration-options/${user._id}`);
                if (response.data.success) {
                    setDurationOptions(response.data.data);
                }
            }
        } catch (error) {
            console.error('Error fetching duration options:', error);
        }
    };

    const handleImageError = (packageId: string) => {
        setFailedImages(prev => new Set([...prev, packageId]));
    };

    const handleToggleStatus = async (packageId: string) => {
        try {
            await api.put(`/packages/${packageId}/toggle-status`);
            setConfirmDialog(null);
            fetchMyPackages();
        } catch (error: any) {
            showAlertToast(error.response?.data?.message || 'Failed to update package status');
        }
    };


    const calculateServiceCharge = (price: number) => {
        // Rs.10 (Khalti/wallet charge) + 1% of price
        // e.g. price=10 → 10 + 0.1 = 10.1
        return Number((10 + price * 0.01).toFixed(2));
    };

    const calculateFinalPrice = (price: number) => {
        return price + calculateServiceCharge(price);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const price = parseFloat(formData.price);

            // Create FormData to handle file upload
            const formDataToSend = new FormData();
            formDataToSend.append('title', formData.title);
            formDataToSend.append('description', formData.description);
            formDataToSend.append('price', price.toString());
            formDataToSend.append('currency', 'NPR');
            formDataToSend.append('duration', parseInt(formData.duration).toString());
            formDataToSend.append('expertise', JSON.stringify(formData.expertise));
            formDataToSend.append('customFields', JSON.stringify(formData.customFields.filter(cf => cf.topic.trim() && cf.description.trim())));

            if (formData.image) {
                formDataToSend.append('image', formData.image);
            }

            if (editingPackage) {
                await api.put(`/packages/${editingPackage._id}`, formDataToSend, {
                    headers: {
                        'Content-Type': 'multipart/form-data'
                    }
                });
            } else {
                await api.post('/packages', formDataToSend, {
                    headers: {
                        'Content-Type': 'multipart/form-data'
                    }
                });
            }
            setShowCreateForm(false);
            setEditingPackage(null);
            resetForm();
            fetchMyPackages();
        } catch (error: any) {
            showAlertToast(error.response?.data?.message || 'Failed to save package');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (packageId: string) => {
        try {
            await api.delete(`/packages/${packageId}`);
            setConfirmDialog(null);
            fetchMyPackages();
        } catch (error: any) {
            showAlertToast(error.response?.data?.message || 'Failed to delete');
        }
    };


    const handleEdit = (pkg: ExpertPackage) => {
        setEditingPackage(pkg);
        setFormData({
            title: pkg.title,
            description: pkg.description,
            price: pkg.price.toString(),
            duration: pkg.duration.toString(),
            expertise: pkg.expertise || [],
            customFields: pkg.customFields || [],
            image: null,
            imagePreview: pkg.image || '',
        });
        setShowCreateForm(true);
    };

    const resetForm = () => {
        setFormData({ title: '', description: '', price: '', duration: '', expertise: [], customFields: [], image: null, imagePreview: '' });
        setCustomFieldInput({ topic: '', description: '' });
        setExpertiseInput('');
    };

    const handleAddExpertise = () => {
        if (expertiseInput.trim() && !formData.expertise.includes(expertiseInput.trim())) {
            setFormData({ ...formData, expertise: [...formData.expertise, expertiseInput.trim()] });
            setExpertiseInput('');
        }
    };

    const handleAddCustomField = () => {
        if (customFieldInput.topic.trim() && customFieldInput.description.trim()) {
            setFormData({
                ...formData,
                customFields: [...formData.customFields, { ...customFieldInput }],
            });
            setCustomFieldInput({ topic: '', description: '' });
        }
    };

    const handleRemoveCustomField = (index: number) => {
        setFormData({
            ...formData,
            customFields: formData.customFields.filter((_, i) => i !== index),
        });
    };

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setFormData({
                ...formData,
                image: file,
                imagePreview: URL.createObjectURL(file),
            });
        }
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'active': return 'bg-green-100 text-green-800';
            case 'disabled': return 'bg-yellow-100 text-yellow-800';
            case 'deleted': return 'bg-red-100 text-red-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };


    if (loading) return <div className="text-center py-16 text-gray-600">Loading...</div>;

    const activeCount = packages.filter(p => p.status !== 'deleted').length;

    return (
        <div className="p-4 sm:p-6 lg:p-8">
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-[#2d5016] text-3xl font-bold mb-2">My Packages</h1>
                    <p className="text-gray-600">Manage your consultation packages ({activeCount}/5)</p>
                </div>
                {activeCount < 5 && (
                    <button onClick={() => { setEditingPackage(null); resetForm(); setShowCreateForm(true); }}
                        className="bg-[#2d5016] text-white px-6 py-3 rounded hover:bg-[#4a7c2a]">+ Create Package</button>
                )}
            </div>

            {/* Create/Edit Modal */}
            {showCreateForm && (
                <div className="app-overlay z-50 flex items-center justify-center p-4">
                    <div className="app-modal-panel max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6">
                        <h2 className="text-2xl font-bold mb-4">{editingPackage ? 'Edit Package' : 'Create Package'}</h2>
                        <form onSubmit={handleSubmit}>
                            <div className="mb-4">
                                <label className="block text-gray-700 font-medium mb-2">Title *</label>
                                <input type="text" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                    className="w-full rounded-xl border border-[#cad8bb] px-4 py-2.5 shadow-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10" required />
                            </div>
                            <div className="mb-4">
                                <label className="block text-gray-700 font-medium mb-2">Description *</label>
                                <textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    className="w-full rounded-xl border border-[#cad8bb] px-4 py-2.5 shadow-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10" rows={4} required />
                            </div>

                            {/* Package Image */}
                            <div className="mb-4">
                                <label className="block text-gray-700 font-medium mb-2">Package Image</label>
                                <div className="rounded-xl border-2 border-dashed border-[#c8d7b8] bg-[#fbfdf7] p-4">
                                    {formData.imagePreview ? (
                                        <div className="relative">
                                            <img
                                                src={formData.imagePreview}
                                                alt="Package preview"
                                                className="w-full h-40 object-cover rounded mb-2"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setFormData({ ...formData, image: null, imagePreview: '' })}
                                                className="text-red-600 hover:text-red-800 text-sm font-medium"
                                            >
                                                Remove Image
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="text-center py-4">
                                            <svg className="mx-auto h-8 w-8 text-gray-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                            </svg>
                                            <p className="text-sm text-gray-600 mb-1">Upload a package image</p>
                                            <p className="text-xs text-gray-400">PNG, JPG up to 5MB</p>
                                        </div>
                                    )}
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageChange}
                                        className="w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#eaf2de] file:px-4 file:py-2 file:font-medium file:text-[#2d5016] hover:file:bg-[#dce9cc]"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4 mb-4">
                                <div>
                                    <label className="block text-gray-700 font-medium mb-2">Price (NRS) *</label>
                                    <input type="number" value={formData.price} onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                                        className="w-full rounded-xl border border-[#cad8bb] px-4 py-2.5 shadow-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10" min="1" required />
                                    {formData.price && parseFloat(formData.price) > 0 && (
                                        <div className="mt-2 p-3 bg-green-50 rounded border border-green-200 text-sm">
                                            <div className="flex justify-between text-gray-600">
                                                <span>Price:</span>
                                                <span>NRS {parseFloat(formData.price).toLocaleString()}</span>
                                            </div>
                                            <div className="flex justify-between text-gray-500">
                                                <span>Service Charge:</span>
                                                <span>NRS {calculateServiceCharge(parseFloat(formData.price)).toLocaleString()}</span>
                                            </div>
                                            <div className="flex justify-between font-bold text-[#2d5016] border-t border-green-200 pt-1 mt-1">
                                                <span>Final Price (buyer pays):</span>
                                                <span>NRS {calculateFinalPrice(parseFloat(formData.price)).toLocaleString()}</span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-gray-700 font-medium mb-2">Duration (hours) *</label>
                                    {durationOptions.length > 0 ? (
                                        <select value={formData.duration} onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                                            className="w-full rounded-xl border border-[#cad8bb] px-4 py-2.5 shadow-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10" required>
                                            <option value="">Select duration</option>
                                            {durationOptions.map(h => (
                                                <option key={h} value={h}>{h} hour{h > 1 ? 's' : ''}</option>
                                            ))}
                                        </select>
                                    ) : (
                                        <div className="px-4 py-2 bg-yellow-50 border border-yellow-200 rounded text-sm text-yellow-700">
                                            No availability slots set. Please <button type="button" onClick={() => navigate('/expert/availability')}
                                                className="underline font-medium">update your availability</button> first.
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Expertise */}
                            <div className="mb-4">
                                <label className="block text-gray-700 font-medium mb-2">Expertise</label>
                                <div className="flex gap-2 mb-2">
                                    <input type="text" value={expertiseInput} onChange={(e) => setExpertiseInput(e.target.value)}
                                        onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddExpertise())} placeholder="Add expertise"
                                        className="flex-1 rounded-xl border border-[#cad8bb] px-4 py-2.5 shadow-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10" />
                                    <button type="button" onClick={handleAddExpertise} className="rounded-xl bg-[#2d5016] px-4 py-2 text-white transition-colors hover:bg-[#4a7c2a]">Add</button>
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

                            {/* Custom Fields */}
                            <div className="mb-4">
                                <label className="block text-gray-700 font-medium mb-2">Additional Details</label>
                                <p className="text-xs text-gray-500 mb-2">Add extra information like Education, Certifications, etc.</p>
                                {formData.customFields.length > 0 && (
                                    <div className="space-y-2 mb-3">
                                        {formData.customFields.map((cf, i) => (
                                            <div key={i} className="flex items-start gap-2 p-3 bg-gray-50 rounded border">
                                                <div className="flex-1">
                                                    <p className="font-medium text-sm text-gray-800">{cf.topic}</p>
                                                    <p className="text-sm text-gray-600">{cf.description}</p>
                                                </div>
                                                <button type="button" onClick={() => handleRemoveCustomField(i)}
                                                    className="text-red-500 hover:text-red-700 text-lg">×</button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                <div className="flex gap-2">
                                    <input type="text" value={customFieldInput.topic} onChange={(e) => setCustomFieldInput({ ...customFieldInput, topic: e.target.value })}
                                        placeholder="Topic (e.g. Education)" className="w-1/3 rounded-xl border border-[#cad8bb] px-3 py-2 shadow-sm text-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10" />
                                    <input type="text" value={customFieldInput.description} onChange={(e) => setCustomFieldInput({ ...customFieldInput, description: e.target.value })}
                                        placeholder="Description" className="flex-1 rounded-xl border border-[#cad8bb] px-3 py-2 shadow-sm text-sm focus:border-[#2d5016] focus:outline-none focus:ring-2 focus:ring-[#2d5016]/10"
                                        onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddCustomField())} />
                                    <button type="button" onClick={handleAddCustomField} className="rounded-xl bg-[#5b6c4f] px-3 py-2 text-sm text-white transition-colors hover:bg-[#495a3f]">Add</button>
                                </div>
                            </div>

                            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                                <button type="button" onClick={() => { setShowCreateForm(false); setEditingPackage(null); }} className="rounded-xl bg-[#e5ebda] px-6 py-2.5 text-[#304823] transition-colors hover:bg-[#d7e3ca]">Cancel</button>
                                <button type="submit" disabled={saving || (durationOptions.length === 0)}
                                    className="rounded-xl bg-[#2d5016] px-6 py-2.5 text-white transition-colors hover:bg-[#4a7c2a] disabled:opacity-50">{saving ? 'Saving...' : (editingPackage ? 'Update' : 'Create')}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Packages */}
            {packages.length === 0 ? (
                <div className="bg-white rounded-lg shadow-md p-8 text-center">
                    <h3 className="text-xl font-semibold text-gray-700 mb-2">No Packages Yet</h3>
                    <p className="text-gray-500 mb-4">Create your first package to start receiving clients.</p>
                    <button onClick={() => { resetForm(); setShowCreateForm(true); }} className="bg-[#2d5016] text-white px-6 py-2 rounded">Create Package</button>
                </div>
            ) : (
                <div className="space-y-6">
                    {packages.map((pkg) => (
                        <div key={pkg._id} className="bg-white rounded-lg shadow-md overflow-hidden">
                            {/* Package Image */}
                            <div className="relative w-full h-48">
                                {pkg.image && !failedImages.has(pkg._id) ? (
                                    <img
                                        src={pkg.image.startsWith('http') ? pkg.image : `http://localhost:5000${pkg.image}`}
                                        alt={pkg.title}
                                        className="w-full h-full object-cover"
                                        onError={() => handleImageError(pkg._id)}
                                    />
                                ) : (
                                    <div className={`w-full h-full bg-gradient-to-br ${getGradient(pkg._id)} flex items-center justify-center`}>
                                        <span className="text-white text-4xl font-bold opacity-20">{pkg.title.charAt(0).toUpperCase()}</span>
                                    </div>
                                )}
                            </div>

                            <div className="p-6 border-b border-gray-100">
                                <div className="flex justify-between items-start">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-3 mb-2">
                                            <h3 className="text-xl font-bold text-[#2d5016]">{pkg.title}</h3>
                                            <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusBadge(pkg.status || 'active')}`}>
                                                {(pkg.status || 'active').charAt(0).toUpperCase() + (pkg.status || 'active').slice(1)}
                                            </span>
                                        </div>
                                        <p className="text-gray-600 text-sm mb-2">{pkg.description}</p>
                                        <div className="flex items-center gap-6 text-sm flex-wrap">
                                            <span className="font-semibold text-[#2d5016]">
                                                NRS {pkg.finalPrice?.toLocaleString() || pkg.price.toLocaleString()}
                                            </span>
                                            <span className="text-gray-500">Duration: {pkg.duration} hour{pkg.duration > 1 ? 's' : ''}</span>
                                            {pkg.averageRating && pkg.averageRating > 0 && (
                                                <span className="text-yellow-600">★ {pkg.averageRating.toFixed(1)} ({pkg.totalRatings} reviews)</span>
                                            )}
                                        </div>
                                        {/* Custom Fields */}
                                        {pkg.customFields && pkg.customFields.length > 0 && (
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                {pkg.customFields.map((cf, i) => (
                                                    <span key={i} className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs">
                                                        <strong>{cf.topic}:</strong> {cf.description}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {pkg.status === 'deleted' ? (
                                            <span className="px-3 py-1 rounded text-xs font-medium bg-red-100 text-red-700">Permanently Deleted</span>
                                        ) : (
                                            <>
                                                <button
                                                    onClick={() => setConfirmDialog({ open: true, type: pkg.status === 'active' ? 'disable' : 'enable', packageId: pkg._id, packageTitle: pkg.title })}
                                                    className={`px-4 py-2 rounded text-sm font-medium ${
                                                        pkg.status === 'active' || (!pkg.status && pkg.isActive)
                                                            ? 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200'
                                                            : 'bg-green-100 text-green-800 hover:bg-green-200'
                                                    }`}
                                                >
                                                    {pkg.status === 'active' || (!pkg.status && pkg.isActive) ? 'Disable' : 'Enable'}
                                                </button>
                                                <button onClick={() => handleEdit(pkg)} className="bg-blue-500 text-white px-4 py-2 rounded text-sm hover:bg-blue-600">Edit</button>
                                                <button
                                                    onClick={() => setConfirmDialog({ open: true, type: 'delete', packageId: pkg._id, packageTitle: pkg.title })}
                                                    className="bg-red-500 text-white px-4 py-2 rounded text-sm hover:bg-red-600"
                                                >
                                                    Delete
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Bookings Section */}
                            <div className="p-6 bg-gray-50">
                                <div className="flex items-center justify-between mb-4">
                                    <h4 className="font-semibold text-gray-700">Bookings ({pkg.bookings?.length || 0})</h4>
                                    {pkg.totalRatings && pkg.totalRatings > 0 && (
                                        <button onClick={() => setExpandedReviews(expandedReviews === pkg._id ? null : pkg._id)}
                                            className="text-sm text-blue-600 hover:underline">
                                            {expandedReviews === pkg._id ? 'Hide Reviews' : `View ${pkg.totalRatings} Review(s)`}
                                        </button>
                                    )}
                                </div>
                                {pkg.bookings && pkg.bookings.length > 0 ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {pkg.bookings.slice(0, 6).map((booking) => {
                                            const client = typeof booking.user === 'object' ? booking.user : null;
                                            return (
                                                <div key={booking._id} className="bg-white p-4 rounded-lg border border-gray-200">
                                                    <div className="flex items-center gap-3 mb-2">
                                                        <AvatarCircle
                                                            avatar={client?.avatar}
                                                            name={client ? (client.organizationName || client.name || 'U') : 'U'}
                                                            size="md"
                                                        />
                                                        <div>
                                                            <p className="font-medium text-gray-800">{client ? (client.organizationName || client.name) : 'Client'}</p>
                                                            {(() => {
                                                                const status = getEffectiveMeetingStatus(booking);
                                                                const cls = status === 'missed'
                                                                    ? 'bg-red-100 text-red-700'
                                                                    : status === 'cancelled'
                                                                        ? 'bg-gray-100 text-gray-700'
                                                                    : status === 'completed'
                                                                        ? 'bg-green-100 text-green-700'
                                                                        : status === 'ongoing'
                                                                            ? 'bg-blue-100 text-blue-700'
                                                                            : 'bg-yellow-100 text-yellow-700';
                                                                return (
                                                                    <span className={`text-xs px-2 py-0.5 rounded ${cls}`}>
                                                                        {getEffectiveMeetingStatusLabel(status)}
                                                                    </span>
                                                                );
                                                            })()}
                                                        </div>
                                                    </div>
                                                    <p className="text-xs text-gray-500">
                                                        📅 {new Date(booking.selectedDate).toLocaleDateString()} · {booking.startTime} - {booking.endTime}
                                                    </p>
                                                    <div className="flex items-center justify-between mt-2">
                                                        <span className="text-xs text-gray-500">💰 NRS {booking.consultantEarning?.toLocaleString() || 0}</span>
                                                        <button onClick={() => navigate('/expert/messages')} className="text-xs text-blue-600 hover:underline">Chat</button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <p className="text-gray-500 text-sm">No bookings yet</p>
                                )}

                                {/* Reviews section (expandable) */}
                                {expandedReviews === pkg._id && pkg.ratings && pkg.ratings.length > 0 && (
                                    <div className="mt-4 border-t border-gray-200 pt-4">
                                        <h5 className="font-medium text-gray-700 mb-3">Reviews</h5>
                                        <div className="space-y-3">
                                            {pkg.ratings.map((rating, i) => (
                                                <div key={i} className="bg-white p-3 rounded border">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <span className="text-yellow-500">{'★'.repeat(rating.rating)}{'☆'.repeat(5 - rating.rating)}</span>
                                                        <span className="text-sm font-medium">
                                                            {typeof rating.user === 'object' ? (rating.user.name || 'User') : 'User'}
                                                        </span>
                                                    </div>
                                                    {rating.review && <p className="text-sm text-gray-600">{rating.review}</p>}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* ── Confirmation Dialog ── */}
            {confirmDialog && (
                <div className="app-overlay z-[200] flex items-center justify-center p-4">
                    <div className="app-modal-panel max-w-sm w-full overflow-hidden">
                        <div className={`px-6 py-4 ${
                            confirmDialog.type === 'delete' ? 'bg-red-50' :
                            confirmDialog.type === 'disable' ? 'bg-yellow-50' : 'bg-green-50'
                        }`}>
                            <h3 className={`text-lg font-bold ${
                                confirmDialog.type === 'delete' ? 'text-red-800' :
                                confirmDialog.type === 'disable' ? 'text-yellow-800' : 'text-green-800'
                            }`}>
                                {confirmDialog.type === 'delete' && '🗑️ Delete Package'}
                                {confirmDialog.type === 'disable' && '⏸ Disable Package'}
                                {confirmDialog.type === 'enable' && '▶ Enable Package'}
                            </h3>
                        </div>
                        <div className="px-6 py-4 space-y-3">
                            <p className="text-gray-700 text-sm">
                                <strong>"{confirmDialog.packageTitle}"</strong>
                            </p>
                            {confirmDialog.type === 'delete' && (
                                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                                    <p className="text-red-700 text-sm font-medium">⚠️ This action is permanent and cannot be undone.</p>
                                    <p className="text-red-600 text-xs mt-1">The package will be hidden from clients forever. You will not be able to recover it.</p>
                                </div>
                            )}
                            {confirmDialog.type === 'disable' && (
                                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                                    <p className="text-yellow-700 text-sm">The package will be hidden from clients but you can re-enable it later.</p>
                                </div>
                            )}
                            {confirmDialog.type === 'enable' && (
                                <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                                    <p className="text-green-700 text-sm">The package will become visible to clients again.</p>
                                </div>
                            )}
                        </div>
                        <div className="px-6 py-4 border-t flex items-center justify-end gap-3">
                            <button
                                onClick={() => setConfirmDialog(null)}
                                className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 font-medium"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => {
                                    if (confirmDialog.type === 'delete') handleDelete(confirmDialog.packageId);
                                    else handleToggleStatus(confirmDialog.packageId);
                                }}
                                className={`px-5 py-2 text-sm text-white font-medium rounded-lg transition-colors ${
                                    confirmDialog.type === 'delete' ? 'bg-red-600 hover:bg-red-700' :
                                    confirmDialog.type === 'disable' ? 'bg-yellow-500 hover:bg-yellow-600' :
                                    'bg-green-600 hover:bg-green-700'
                                }`}
                            >
                                {confirmDialog.type === 'delete' ? 'Yes, Delete Permanently' :
                                 confirmDialog.type === 'disable' ? 'Yes, Disable' : 'Yes, Enable'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ExpertMyPackages;

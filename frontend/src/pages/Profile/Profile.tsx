import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import { User, RoleApplication, DeliveryAddress } from '../../types';
import { confirmDialog } from '@/lib/confirm-dialog';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';
import { formatCoordinateLocation, reverseGeocodeLocation } from '../../utils/locationNames';

const Profile: React.FC = () => {
  const { user: authUser, isAuthenticated, updateUser } = useAuth();
  const [user, setUser] = useState<User | null>(null);
  const [applications, setApplications] = useState<RoleApplication[]>([]);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<'info' | 'delivery' | 'payment' | 'roles' | 'applications'>('info');

  // Personal Info form
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', address: '' });

  // Delivery Address form
  const [deliveryForm, setDeliveryForm] = useState<DeliveryAddress>({
    fullName: '', phone: '', addressLine1: '', city: '', state: '', zipCode: '', country: 'Nepal',
    latitude: undefined, longitude: undefined, locationName: '',
  });
  const [geoLocating, setGeoLocating] = useState(false);
  const [savingDelivery, setSavingDelivery] = useState(false);
  const [editingDelivery, setEditingDelivery] = useState(false);

  // Payment Methods
  const [showAddPayment, setShowAddPayment] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    type: 'bank' as 'bank' | 'esewa' | 'khalti' | 'other',
    label: '',
    holderName: '', accountNumber: '', bankName: '', branchName: '', phoneNumber: '', additionalInfo: '',
  });
  const [savingPayment, setSavingPayment] = useState(false);

  // Role Application
  const [showRoleForm, setShowRoleForm] = useState(false);
  const [roleFormData, setRoleFormData] = useState({ role: '' as 'farmer' | 'organization' | 'expert' | '', additionalInfo: {} as any });
  const [documents, setDocuments] = useState<File[]>([]);
  const [documentTypes, setDocumentTypes] = useState<string[]>([]);

  const getDocumentTypeOptions = (role: string) => {
    const commonTypes = [
      { value: 'idproof', label: 'ID Proof (Citizenship/License)' },
      { value: 'other', label: 'Other (Specify below)' },
    ];
    if (role === 'farmer') return [{ value: 'landproof', label: 'Land Ownership Proof' }, { value: 'registration', label: 'Farm Registration' }, ...commonTypes];
    if (role === 'organization') return [{ value: 'businesslicense', label: 'Business License' }, { value: 'registration', label: 'Company Registration' }, { value: 'taxdocument', label: 'Tax Document' }, ...commonTypes];
    if (role === 'expert') return [{ value: 'certificate', label: 'Professional Certificate' }, { value: 'qualification', label: 'Educational Qualification' }, { value: 'experience', label: 'Experience Letter' }, ...commonTypes];
    return commonTypes;
  };

  useEffect(() => {
    if (isAuthenticated && authUser) {
      fetchUserData();
      fetchApplications();
    }
  }, [isAuthenticated, authUser]);

  const fetchUserData = async () => {
    try {
      const response = await api.get('/auth/me');
      if (response.data.success) {
        const u = response.data.data;
        setUser(u);
        setFormData({ name: u.name || '', email: u.email || '', phone: u.phone || '', address: u.address || '' });
        if (u.deliveryAddress) {
          setDeliveryForm({ ...u.deliveryAddress, country: u.deliveryAddress.country || 'Nepal' });
        }
      }
    } catch (error) { console.error('Error fetching user data:', error); }
  };

  const fetchApplications = async () => {
    try {
      const response = await api.get('/role-applications/my-applications');
      if (response.data.success) setApplications(response.data.data);
    } catch (error) { console.error('Error fetching applications:', error); }
  };

  const showMsg = (msg: string, type: 'success' | 'error') => {
    if (type === 'success') {
      showSuccessToast(msg);
    } else {
      showErrorToast(msg);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { showMsg('Image must be less than 5MB', 'error'); return; }
    setAvatarUploading(true);
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      const response = await api.put('/auth/profile', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      if (response.data.success) {
        setUser(response.data.data);
        updateUser(response.data.data);
        showMsg('Profile picture updated!', 'success');
      }
    } catch (error: any) { showMsg(error.response?.data?.message || 'Failed to update picture', 'error'); }
    finally { setAvatarUploading(false); if (avatarInputRef.current) avatarInputRef.current.value = ''; }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await api.put('/auth/profile', formData);
      if (response.data.success) { setUser(response.data.data); showMsg('Profile updated successfully!', 'success'); }
    } catch (error: any) { showMsg(error.response?.data?.message || 'Failed to update profile', 'error'); }
  };

  // ── Delivery Address ───────────────────────────────────────────────────────
  const handleGeoLocate = () => {
    if (!navigator.geolocation) { showMsg('Geolocation is not supported by your browser', 'error'); return; }
    setGeoLocating(true);
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude, longitude } = pos.coords;
      try {
        const place = await reverseGeocodeLocation(latitude, longitude);
        setDeliveryForm(prev => ({
          ...prev,
          latitude,
          longitude,
          locationName: place?.name || formatCoordinateLocation(latitude, longitude),
          city: place?.city || '',
          state: place?.state || '',
          zipCode: place?.postcode || '',
          country: place?.country || 'Nepal',
          addressLine1: prev.addressLine1 || place?.addressLine || '',
        }));
      } catch { /* ignore reverse geocode errors, lat/lng are still saved */ }
      setGeoLocating(false);
    }, () => { showMsg('Could not get location. Please allow location access.', 'error'); setGeoLocating(false); });
  };

  const handleSaveDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDelivery(true);
    try {
      const response = await api.put('/auth/profile', { deliveryAddress: deliveryForm });
      if (response.data.success) { setUser(response.data.data); showMsg('Delivery address saved!', 'success'); }
    } catch (error: any) { showMsg(error.response?.data?.message || 'Failed to save address', 'error'); }
    finally { setSavingDelivery(false); }
  };

  // ── Payment Methods ────────────────────────────────────────────────────────
  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPayment(true);
    try {
      const response = await api.post('/auth/payment-methods', {
        ...paymentForm,
        label: paymentForm.label.trim() || `${paymentTypeLabel[paymentForm.type] || 'Payment'} Method`,
      });
      if (response.data.success) {
        setUser(response.data.data);
        showMsg('Payment method added!', 'success');
        setShowAddPayment(false);
        setPaymentForm({ type: 'bank', label: '', holderName: '', accountNumber: '', bankName: '', branchName: '', phoneNumber: '', additionalInfo: '' });
      }
    } catch (error: any) { showMsg(error.response?.data?.message || 'Failed to add payment method', 'error'); }
    finally { setSavingPayment(false); }
  };

  const handleDeletePayment = async (methodId: string) => {
    if (!(await confirmDialog({
      title: 'Delete this payment method?',
      description: 'This saved payment method will be removed from your profile.',
      confirmLabel: 'Delete method',
      variant: 'destructive',
    }))) return;
    try {
      const response = await api.delete(`/auth/payment-methods/${methodId}`);
      if (response.data.success) { setUser(response.data.data); showMsg('Payment method removed', 'success'); }
    } catch (error: any) { showMsg(error.response?.data?.message || 'Failed to delete', 'error'); }
  };

  // ── Role Application ───────────────────────────────────────────────────────
  const handleRoleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setRoleFormData({ ...roleFormData, role: e.target.value as any, additionalInfo: {} });
  };
  const handleAdditionalInfoChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setRoleFormData({ ...roleFormData, additionalInfo: { ...roleFormData.additionalInfo, [e.target.name]: e.target.value } });
  };
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      setDocuments(prev => [...prev, ...newFiles]);
      setDocumentTypes(prev => [...prev, ...newFiles.map(() => 'idproof')]);
    }
  };
  const handleDocumentTypeChange = (index: number, type: string) => {
    setDocumentTypes(prev => { const u = [...prev]; u[index] = type; return u; });
  };
  const removeDocument = (index: number) => {
    setDocuments(prev => prev.filter((_, i) => i !== index));
    setDocumentTypes(prev => prev.filter((_, i) => i !== index));
  };
  const handleRoleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Validate personal info is filled
    if (!formData.name || !formData.phone || !formData.address) {
      showMsg('Please fill in all personal info (Name, Phone, Address) before applying for a role', 'error');
      return;
    }
    try {
      const fd = new FormData();
      fd.append('role', roleFormData.role);
      fd.append('additionalInfo', JSON.stringify(roleFormData.additionalInfo));
      fd.append('documentTypes', JSON.stringify(documentTypes));
      documents.forEach(f => fd.append('documents', f));
      const response = await api.post('/role-applications', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      if (response.data.success) {
        showMsg('Role application submitted successfully!', 'success');
        setShowRoleForm(false);
        setRoleFormData({ role: '', additionalInfo: {} });
        setDocuments([]); setDocumentTypes([]);
        fetchApplications(); fetchUserData();
      }
    } catch (error: any) { showMsg(error.response?.data?.message || 'Failed to submit application', 'error'); }
  };

  const getInitials = (name: string) => name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  const paymentTypeLabel: Record<string, string> = { bank: 'Bank', esewa: 'eSewa', khalti: 'Khalti', other: 'Other' };
  const paymentTypeBadge: Record<string, string> = {
    bank: 'bg-blue-50 text-blue-700 border-blue-200',
    esewa: 'bg-green-50 text-green-700 border-green-200',
    khalti: 'bg-purple-50 text-purple-700 border-purple-200',
    other: 'bg-gray-100 text-gray-700 border-gray-300',
  };

  const isRoleUser = user?.roles && (user.roles.includes('farmer') || user.roles.includes('organization') || user.roles.includes('expert'));

  const tabs = [
    { key: 'info', label: 'Personal Info', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
    { key: 'delivery', label: 'Delivery Address', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z' },
    ...(isRoleUser ? [{ key: 'payment', label: 'Payment Methods', icon: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z' }] : []),
    { key: 'roles', label: 'Apply for Role', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' },
    { key: 'applications', label: 'Applications', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
  ] as { key: 'info' | 'delivery' | 'payment' | 'roles' | 'applications'; label: string; icon: string }[];

  if (!isAuthenticated) {
    return <div className="text-center py-16 text-gray-600">Please login to view your profile</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">

      {/* Header banner */}
      <div className="bg-gradient-to-r from-[#2d5016] to-[#4a7c2a]">
        <div className="page-shell-wide pt-10 pb-24">
          <h1 className="text-white text-2xl font-semibold">My Profile</h1>
          <p className="text-green-100 text-sm mt-1">Manage your account settings and preferences</p>
        </div>
      </div>

      <div className="page-shell-wide -mt-16 pb-12">
        {/* Profile card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-6">
          <div className="p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6">
            <div className="relative group">
              <input ref={avatarInputRef} type="file" accept="image/jpeg,image/jpg,image/png,image/webp" onChange={handleAvatarUpload} className="hidden" />
              <button type="button" onClick={() => avatarInputRef.current?.click()} disabled={avatarUploading}
                className="relative w-28 h-28 rounded-full overflow-hidden border-4 border-white shadow-lg cursor-pointer bg-transparent p-0 block focus:outline-none focus:ring-2 focus:ring-[#2d5016] focus:ring-offset-2">
                {user?.avatar ? (
                  <img src={`http://localhost:5000/${user.avatar}`} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#2d5016] to-[#4a7c2a] flex items-center justify-center">
                    <span className="text-white text-3xl font-bold">{user?.name ? getInitials(user.name) : '?'}</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-full">
                  {avatarUploading ? (
                    <svg className="animate-spin w-6 h-6 text-white" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                  ) : (
                    <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                  )}
                </div>
              </button>
            </div>
            <div className="flex-1 text-center sm:text-left">
              <h2 className="text-2xl font-bold text-gray-900">{user?.name}</h2>
              <p className="text-gray-500 text-sm mt-0.5">{user?.email}</p>
              <div className="flex flex-wrap gap-2 mt-3 justify-center sm:justify-start">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700 capitalize">{user?.role}</span>
                {user?.roles?.map(role => (
                  <span key={role} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200 capitalize">{role}</span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="border-b border-gray-200">
            <div className="overflow-x-auto">
            <nav className="flex min-w-max">
              {tabs.map(tab => (
                <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                  className={`px-5 py-4 text-sm font-medium border-b-2 transition-colors bg-transparent cursor-pointer flex items-center gap-2 whitespace-nowrap ${activeTab === tab.key ? 'border-[#2d5016] text-[#2d5016]' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}>
                  <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={tab.icon} />
                  </svg>
                  {tab.label}
                </button>
              ))}
            </nav>
            </div>
          </div>

          <div className="p-4 sm:p-6 lg:p-8">

            {/* ── Personal Info ─────────────────────────────────────────────── */}
            {activeTab === 'info' && (
              <form onSubmit={handleUpdate} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Full Name</label>
                    <input type="text" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} required
                      className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20 focus:border-[#2d5016] transition-colors" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Email Address</label>
                    <input type="email" value={formData.email} disabled
                      className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm bg-gray-50 text-gray-500 cursor-not-allowed" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone Number</label>
                    <input type="tel" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} placeholder="Enter your phone number"
                      className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20 focus:border-[#2d5016] transition-colors" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Address</label>
                    <input type="text" value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })} placeholder="Enter your address"
                      className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20 focus:border-[#2d5016] transition-colors" />
                  </div>
                </div>
                <div className="pt-2">
                  <button type="submit" className="bg-[#2d5016] text-white px-6 py-2.5 rounded-lg border-none cursor-pointer text-sm font-medium hover:bg-[#4a7c2a] transition-colors">
                    Save Changes
                  </button>
                </div>
              </form>
            )}

            {/* ── Delivery Address ──────────────────────────────────────────── */}
            {activeTab === 'delivery' && (
              <div className="space-y-5">
                {user?.deliveryAddress && user.deliveryAddress.fullName && !editingDelivery ? (
                  <>
                    <div className="flex items-start justify-between p-4 rounded-lg border border-gray-200 hover:border-gray-300 transition-colors gap-3">
                      <div className="flex-1">
                        <p className="font-medium text-gray-800 text-sm">{user.deliveryAddress.fullName}</p>
                        <p className="text-xs text-gray-500 mt-0.5">Phone: {user.deliveryAddress.phone}</p>
                        <p className="text-xs text-gray-500 mt-1">{user.deliveryAddress.addressLine1}</p>
                        <p className="text-xs text-gray-500">{user.deliveryAddress.city}{user.deliveryAddress.state ? `, ${user.deliveryAddress.state}` : ''} {user.deliveryAddress.zipCode}</p>
                        <p className="text-xs text-gray-500">{user.deliveryAddress.country}</p>
                        {user.deliveryAddress.latitude && user.deliveryAddress.longitude && (
                          <p className="text-xs text-green-600 mt-1">
                            ✓ Location verified: {formatCoordinateLocation(
                              user.deliveryAddress.latitude,
                              user.deliveryAddress.longitude,
                              user.deliveryAddress.locationName
                            )}
                          </p>
                        )}
                      </div>
                      <button onClick={() => setEditingDelivery(true)}
                        className="p-1.5 text-blue-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors border-none bg-transparent cursor-pointer flex-shrink-0">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                      </button>
                    </div>
                    <p className="text-sm text-gray-500">Click edit to update your delivery address.</p>
                  </>
                ) : (
                  <form onSubmit={handleSaveDelivery} className="space-y-5">
                    <div className="flex items-start justify-between flex-wrap gap-3">
                      <p className="text-sm text-gray-500">Save your delivery address so it auto-fills at checkout.</p>
                      <button type="button" onClick={handleGeoLocate} disabled={geoLocating}
                        className="flex items-center gap-2 px-3 py-2 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-sm font-medium hover:bg-blue-100 transition-colors cursor-pointer disabled:opacity-50 flex-shrink-0">
                        {geoLocating ? (
                          <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path></svg>
                        ) : (
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                        )}
                        {geoLocating ? 'Locating...' : 'Use My Location'}
                      </button>
                    </div>

                    {deliveryForm.latitude && deliveryForm.longitude && (
                      <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                        <svg className="w-3.5 h-3.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" /></svg>
                        Location pinned: {formatCoordinateLocation(
                          deliveryForm.latitude,
                          deliveryForm.longitude,
                          deliveryForm.locationName || deliveryForm.city
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Full Name</label>
                        <input type="text" value={deliveryForm.fullName || ''} onChange={e => setDeliveryForm({ ...deliveryForm, fullName: e.target.value })} placeholder="Recipient name"
                          className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20 focus:border-[#2d5016] transition-colors" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone</label>
                        <input type="tel" value={deliveryForm.phone || ''} onChange={e => setDeliveryForm({ ...deliveryForm, phone: e.target.value })} placeholder="Phone number"
                          className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20 focus:border-[#2d5016] transition-colors" />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Address Line</label>
                        <input type="text" value={deliveryForm.addressLine1 || ''} onChange={e => setDeliveryForm({ ...deliveryForm, addressLine1: e.target.value })} placeholder="Street address, house number"
                          className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20 focus:border-[#2d5016] transition-colors" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">City</label>
                        <input type="text" value={deliveryForm.city || ''} onChange={e => setDeliveryForm({ ...deliveryForm, city: e.target.value })} placeholder="City"
                          className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20 focus:border-[#2d5016] transition-colors" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">State / Province</label>
                        <input type="text" value={deliveryForm.state || ''} onChange={e => setDeliveryForm({ ...deliveryForm, state: e.target.value })} placeholder="Province / State"
                          className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20 focus:border-[#2d5016] transition-colors" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Zip / Postal Code</label>
                        <input type="text" value={deliveryForm.zipCode || ''} onChange={e => setDeliveryForm({ ...deliveryForm, zipCode: e.target.value })} placeholder="Postal code"
                          className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20 focus:border-[#2d5016] transition-colors" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Country</label>
                        <input type="text" value={deliveryForm.country || 'Nepal'} onChange={e => setDeliveryForm({ ...deliveryForm, country: e.target.value })}
                          className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20 focus:border-[#2d5016] transition-colors" />
                      </div>
                    </div>
                    <div className="flex gap-3 pt-2">
                      <button type="submit" disabled={savingDelivery}
                        className="bg-[#2d5016] text-white px-6 py-2.5 rounded-lg border-none cursor-pointer text-sm font-medium hover:bg-[#4a7c2a] transition-colors disabled:opacity-50">
                        {savingDelivery ? 'Saving...' : 'Save Address'}
                      </button>
                      {user?.deliveryAddress && user.deliveryAddress.fullName && (
                        <button type="button" onClick={() => setEditingDelivery(false)}
                          className="px-6 py-2.5 rounded-lg border border-gray-300 text-gray-700 bg-white cursor-pointer text-sm font-medium hover:bg-gray-50 transition-colors">
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* ── Payment Methods ───────────────────────────────────────────── */}
            {activeTab === 'payment' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <p className="text-sm text-gray-500">Add your bank accounts and wallets. You'll select one when making a payment request.</p>
                  {!showAddPayment && (
                    <button onClick={() => setShowAddPayment(true)}
                      className="flex items-center gap-1.5 bg-[#2d5016] text-white px-4 py-2 rounded-lg border-none cursor-pointer text-sm font-medium hover:bg-[#4a7c2a] transition-colors flex-shrink-0">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                      Add Method
                    </button>
                  )}
                </div>

                {/* Saved methods list */}
                {user?.paymentMethods && user.paymentMethods.length > 0 && (
                  <div className="space-y-3">
                    {user.paymentMethods.map(method => (
                      <div key={method._id} className="flex items-start justify-between p-4 rounded-lg border border-gray-200 hover:border-gray-300 transition-colors gap-3">
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <div className={`mt-0.5 px-2 py-0.5 rounded text-xs font-semibold border flex-shrink-0 ${paymentTypeBadge[method.type]}`}>
                            {paymentTypeLabel[method.type]}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-gray-800 text-sm">{method.holderName}</p>
                            <p className="text-xs text-gray-500 mt-0.5">Holder: {method.holderName}</p>
                            {method.bankName && <p className="text-xs text-gray-500">Bank: {method.bankName}{method.branchName ? ` — ${method.branchName}` : ''}</p>}
                            {method.accountNumber && <p className="text-xs text-gray-500">Account: {method.accountNumber}</p>}
                            {method.phoneNumber && <p className="text-xs text-gray-500">Phone: {method.phoneNumber}</p>}
                            {method.additionalInfo && <p className="text-xs text-gray-400 mt-0.5 italic">{method.additionalInfo}</p>}
                          </div>
                        </div>
                        <button onClick={() => handleDeletePayment(method._id)}
                          className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border-none bg-transparent cursor-pointer flex-shrink-0">
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {!user?.paymentMethods?.length && !showAddPayment && (
                  <div className="text-center py-8 border-2 border-dashed border-gray-200 rounded-xl">
                    <svg className="w-10 h-10 mx-auto text-gray-300 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
                    <p className="text-gray-400 text-sm">No payment methods added yet</p>
                    <p className="text-gray-400 text-xs mt-0.5">Add a bank account or digital wallet</p>
                  </div>
                )}

                {/* Add payment method form */}
                {showAddPayment && (
                  <form onSubmit={handleAddPayment} className="border border-gray-200 rounded-xl p-5 space-y-4 bg-gray-50/50">
                    <h3 className="font-semibold text-gray-800 text-sm">Add Payment Method</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Type</label>
                        <select value={paymentForm.type} onChange={e => setPaymentForm({ ...paymentForm, type: e.target.value as any })} required
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#2d5016]">
                          <option value="bank">Bank Account</option>
                          <option value="esewa">eSewa</option>
                          <option value="khalti">Khalti</option>
                          <option value="other">Other</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Label</label>
                        <input type="text" value={paymentForm.label} onChange={e => setPaymentForm({ ...paymentForm, label: e.target.value })} placeholder="e.g. Personal Bank Account"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#2d5016]" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Account Holder Name</label>
                        <input type="text" value={paymentForm.holderName} onChange={e => setPaymentForm({ ...paymentForm, holderName: e.target.value })} required placeholder="Full name on account"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#2d5016]" />
                      </div>
                      {(paymentForm.type === 'esewa' || paymentForm.type === 'khalti') && (
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Registered Phone Number</label>
                          <input type="tel" value={paymentForm.phoneNumber} onChange={e => setPaymentForm({ ...paymentForm, phoneNumber: e.target.value })} placeholder="98XXXXXXXX"
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#2d5016]" />
                        </div>
                      )}
                      {paymentForm.type === 'bank' && (
                        <>
                          <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">Bank Name</label>
                            <input type="text" value={paymentForm.bankName} onChange={e => setPaymentForm({ ...paymentForm, bankName: e.target.value })} placeholder="e.g. Nepal Bank Limited"
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#2d5016]" />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">Branch Name</label>
                            <input type="text" value={paymentForm.branchName} onChange={e => setPaymentForm({ ...paymentForm, branchName: e.target.value })} placeholder="Branch name"
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#2d5016]" />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">Account Number</label>
                            <input type="text" value={paymentForm.accountNumber} onChange={e => setPaymentForm({ ...paymentForm, accountNumber: e.target.value })} placeholder="Account number"
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#2d5016]" />
                          </div>
                        </>
                      )}
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-gray-600 mb-1">Additional Info <span className="text-gray-400">(optional)</span></label>
                        <input type="text" value={paymentForm.additionalInfo} onChange={e => setPaymentForm({ ...paymentForm, additionalInfo: e.target.value })} placeholder="Any other notes"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#2d5016]" />
                      </div>
                    </div>
                    <div className="flex gap-3 pt-1">
                      <button type="submit" disabled={savingPayment}
                        className="bg-[#2d5016] text-white px-5 py-2 rounded-lg border-none cursor-pointer text-sm font-medium hover:bg-[#4a7c2a] transition-colors disabled:opacity-50">
                        {savingPayment ? 'Saving...' : 'Save Method'}
                      </button>
                      <button type="button" onClick={() => setShowAddPayment(false)}
                        className="px-5 py-2 rounded-lg border border-gray-300 text-gray-700 bg-white cursor-pointer text-sm font-medium hover:bg-gray-50 transition-colors">
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* ── Apply for Role ────────────────────────────────────────────── */}
            {activeTab === 'roles' && (
              <div>
                {(() => {
                  const availableRoles: ('farmer' | 'organization' | 'expert')[] = (['farmer', 'organization', 'expert'] as const).filter(role => !user?.roles.includes(role));
                  if (availableRoles.length === 0) {
                    return (
                      <div className="text-center py-8">
                        <svg className="w-12 h-12 mx-auto text-green-400 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        <p className="text-gray-600 font-medium">You have all available roles!</p>
                      </div>
                    );
                  }
                  return !showRoleForm ? (
                    <div className="text-center py-6">
                      <p className="text-gray-600 mb-1">Available roles: {availableRoles.map(r => r.charAt(0).toUpperCase() + r.slice(1)).join(', ')}</p>
                      <p className="text-gray-400 text-sm mb-4">Apply for a new role to unlock additional features.</p>
                      <button onClick={() => setShowRoleForm(true)} className="bg-[#2d5016] text-white px-6 py-2.5 rounded-lg border-none cursor-pointer text-sm font-medium hover:bg-[#4a7c2a] transition-colors">
                        Apply for {availableRoles.length > 1 ? 'a Role' : `${availableRoles[0]} Role`}
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleRoleSubmit} className="space-y-5">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Select Role</label>
                        <select value={roleFormData.role} onChange={handleRoleChange} required
                          className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/20 focus:border-[#2d5016]">
                          <option value="">Select a role to apply for</option>
                          {!user?.roles.includes('farmer') && <option value="farmer">Farmer - Manage farms, create products, post jobs, request consultations</option>}
                          {!user?.roles.includes('organization') && <option value="organization">Organization - Create products, post jobs</option>}
                          {!user?.roles.includes('expert') && <option value="expert">Expert - Provide consultations to farmers</option>}
                        </select>
                      </div>
                      {roleFormData.role === 'farmer' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1.5">Farm Size</label>
                            <input type="text" name="farmSize" onChange={handleAdditionalInfoChange} placeholder="e.g., 5 acres"
                              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#2d5016]" />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1.5">Years of Experience</label>
                            <input type="number" name="yearsOfExperience" onChange={handleAdditionalInfoChange} placeholder="e.g., 10"
                              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#2d5016]" />
                          </div>
                        </div>
                      )}
                      {roleFormData.role === 'organization' && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1.5">Organization Name</label>
                          <input type="text" name="organizationName" onChange={handleAdditionalInfoChange} required
                            className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#2d5016]" />
                        </div>
                      )}
                      {roleFormData.role === 'expert' && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1.5">Expertise Areas (comma separated)</label>
                          <input type="text" name="expertise" onChange={handleAdditionalInfoChange} placeholder="e.g., Crop Management, Soil Science"
                            className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#2d5016]" />
                        </div>
                      )}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Supporting Documents</label>
                        <p className="text-xs text-gray-400 mb-3">PDF, DOC, DOCX, JPG, PNG up to 10MB each</p>
                        <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:border-[#2d5016] transition-colors cursor-pointer bg-gray-50/50"
                          onClick={() => document.getElementById('doc-upload')?.click()}>
                          <svg className="mx-auto h-10 w-10 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
                          <p className="mt-2 text-sm text-gray-600">Click to upload</p>
                          <input id="doc-upload" type="file" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={handleFileChange} className="hidden" />
                        </div>
                        {documents.length > 0 && (
                          <div className="mt-3 space-y-2">
                            {documents.map((file, index) => (
                              <div key={index} className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                                <div className="flex-shrink-0 w-9 h-9 bg-green-100 rounded-lg flex items-center justify-center">
                                  <svg className="w-4 h-4 text-[#2d5016]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-gray-700 truncate">{file.name}</p>
                                  <p className="text-xs text-gray-400">{(file.size / 1024).toFixed(1)} KB</p>
                                </div>
                                <div className="flex flex-col gap-1.5">
                                  <select value={(() => { const ct = documentTypes[index]; const opts = getDocumentTypeOptions(roleFormData.role); return opts.some(o => o.value === ct) ? ct : 'other'; })()}
                                    onChange={e => { const v = e.target.value; handleDocumentTypeChange(index, v === 'other' ? '' : v); }}
                                    className="px-2 py-1 text-xs border border-gray-300 rounded-lg focus:outline-none focus:border-[#2d5016]">
                                    {getDocumentTypeOptions(roleFormData.role).map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                                  </select>
                                  {(() => { const ct = documentTypes[index]; const opts = getDocumentTypeOptions(roleFormData.role); if (!opts.some(o => o.value === ct) || ct === 'other') return <input type="text" placeholder="Specify type" value={ct === 'other' ? '' : ct} onChange={e => handleDocumentTypeChange(index, e.target.value)} className="px-2 py-1 text-xs border border-gray-300 rounded-lg focus:outline-none focus:border-[#2d5016]" autoFocus />; return null; })()}
                                </div>
                                <button type="button" onClick={() => removeDocument(index)} className="flex-shrink-0 p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors border-none bg-transparent cursor-pointer">
                                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex gap-3">
                        <button type="submit" className="bg-[#2d5016] text-white px-6 py-2.5 rounded-lg border-none cursor-pointer text-sm font-medium hover:bg-[#4a7c2a] transition-colors">Submit Application</button>
                        <button type="button" onClick={() => { setShowRoleForm(false); setRoleFormData({ role: '', additionalInfo: {} }); setDocuments([]); setDocumentTypes([]); }}
                          className="px-6 py-2.5 rounded-lg border border-gray-300 text-gray-700 bg-white cursor-pointer text-sm font-medium hover:bg-gray-50 transition-colors">Cancel</button>
                      </div>
                    </form>
                  );
                })()}
              </div>
            )}

            {/* ── Applications ──────────────────────────────────────────────── */}
            {activeTab === 'applications' && (
              <div>
                {applications.length === 0 ? (
                  <div className="text-center py-8">
                    <svg className="w-12 h-12 mx-auto text-gray-300 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                    <p className="text-gray-500">No applications submitted yet</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {applications.map(app => (
                      <div key={app._id} className="flex items-center justify-between p-4 rounded-lg border border-gray-200 hover:border-gray-300 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${app.status === 'approved' ? 'bg-green-100' : app.status === 'pending' ? 'bg-yellow-100' : 'bg-red-100'}`}>
                            <svg className={`w-4 h-4 ${app.status === 'approved' ? 'text-green-600' : app.status === 'pending' ? 'text-yellow-600' : 'text-red-600'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              {app.status === 'approved' ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /> : app.status === 'pending' ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /> : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />}
                            </svg>
                          </div>
                          <div>
                            <p className="font-medium text-gray-800 capitalize text-sm">{app.role}</p>
                            <p className="text-xs text-gray-400">Applied {app.createdAt ? new Date(app.createdAt).toLocaleDateString() : 'N/A'}</p>
                            {app.rejectionReason && <p className="text-xs text-red-600 mt-0.5">Reason: {app.rejectionReason}</p>}
                          </div>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${app.status === 'pending' ? 'bg-yellow-50 text-yellow-700 border border-yellow-200' : app.status === 'approved' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                          {app.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;

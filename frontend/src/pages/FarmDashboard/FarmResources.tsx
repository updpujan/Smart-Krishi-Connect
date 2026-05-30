import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { Field } from '../../types';
import FarmFormModal from '../../components/Farm/FarmFormModal';
import { confirmDialog } from '@/lib/confirm-dialog';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';
import { formatCoordinateLocation, reverseGeocodeLocation } from '../../utils/locationNames';

const soilTypes = ['Clay', 'Sandy', 'Loam', 'Clay Loam', 'Sandy Loam', 'Silt', 'Silty Clay', 'Peaty', 'Chalky'];
const irrigationTypes = [
  { value: 'rainfed', label: '🌧 Rainfed' },
  { value: 'irrigated', label: '💧 Irrigated' },
  { value: 'drip', label: '🚿 Drip' },
  { value: 'sprinkler', label: '🌀 Sprinkler' },
];

const emptyField = {
  name: '',
  area: '',
  unit: 'hectares' as 'hectares' | 'acres',
  soilType: '',
  irrigationType: 'rainfed' as Field['irrigationType'],
  latitude: '',
  longitude: '',
  locationName: '',
  address: '',
  notes: '',
};

const FarmResources: React.FC = () => {
  const [fields, setFields] = useState<Field[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyField);
  const [editId, setEditId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [expandedField, setExpandedField] = useState<string | null>(null);

  useEffect(() => {
    fetchFields();
  }, []);

  const fetchFields = async () => {
    setLoading(true);
    try {
      const res = await api.get('/farm/fields');
      if (res.data.success) setFields(res.data.data || []);
    } catch {}
    finally { setLoading(false); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const latitude = form.latitude ? Number(form.latitude) : undefined;
      const longitude = form.longitude ? Number(form.longitude) : undefined;
      let locationName = form.locationName || form.address || undefined;

      if (!locationName && latitude != null && longitude != null) {
        const place = await reverseGeocodeLocation(latitude, longitude);
        locationName = place?.name || formatCoordinateLocation(latitude, longitude);
      }

      const payload = {
        name: form.name,
        area: Number(form.area),
        unit: form.unit,
        soilType: form.soilType || undefined,
        irrigationType: form.irrigationType,
        location: {
          latitude,
          longitude,
          name: locationName,
          address: form.address || undefined,
        },
        notes: form.notes || undefined,
      };
      if (editId) {
        await api.put(`/farm/fields/${editId}`, payload);
        showSuccessToast('Field updated successfully.');
      } else {
        await api.post('/farm/fields', payload);
        showSuccessToast('Field added successfully.');
      }
      setShowForm(false);
      setForm(emptyField);
      setEditId(null);
      fetchFields();
    } catch (err: any) {
      showErrorToast(err?.response?.data?.message || 'Failed to save field.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (f: Field) => {
    setEditId(f._id);
    setForm({
      name: f.name,
      area: String(f.area),
      unit: f.unit,
      soilType: f.soilType || '',
      irrigationType: f.irrigationType || 'rainfed',
      latitude: f.location?.latitude != null ? String(f.location.latitude) : '',
      longitude: f.location?.longitude != null ? String(f.location.longitude) : '',
      locationName: f.location?.name || '',
      address: f.location?.address || '',
      notes: f.notes || '',
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!(await confirmDialog({
      title: 'Delete this field?',
      description: 'This cannot be undone and the field details will be removed.',
      confirmLabel: 'Delete field',
      variant: 'destructive',
    }))) return;
    try {
      await api.delete(`/farm/fields/${id}`);
      showSuccessToast('Field deleted successfully.');
      fetchFields();
    } catch {}
  };

  const areaTotals = fields.reduce((totals, field) => {
    totals[field.unit] += field.area;
    return totals;
  }, {
    hectares: 0,
    acres: 0,
  });
  const activeFields = fields.filter(f => f.isActive).length;
  const areaBreakdown = [
    { key: 'hectares', label: 'Hectares', short: 'ha', total: areaTotals.hectares },
    { key: 'acres', label: 'Acres', short: 'ac', total: areaTotals.acres },
  ].filter(area => area.total > 0);

  return (
    <div className="page-shell space-y-6 2xl:space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-[#2d5016] 2xl:text-3xl">📋 Farm Details</h1>
          <p className="mt-1 text-sm text-gray-500 2xl:text-base">Manage your fields, land parcels, and farm information.</p>
        </div>
        <button onClick={() => { setShowForm(true); setEditId(null); setForm(emptyField); }}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2d5016] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#4a7c2a] sm:w-auto">
          <span>+</span> Add Field
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:gap-5">
        <div className="rounded-2xl border border-green-200 bg-green-50 p-4 shadow-sm 2xl:p-5">
          <p className="text-3xl font-bold text-[#2d5016] 2xl:text-4xl">{fields.length}</p>
          <p className="mt-1 text-xs text-gray-500 2xl:text-sm">Total Fields</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm 2xl:p-5">
          <p className="text-3xl font-bold text-emerald-700 2xl:text-4xl">{activeFields}</p>
          <p className="mt-1 text-xs text-gray-500 2xl:text-sm">Active Fields</p>
        </div>
        <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-4 shadow-sm 2xl:p-5">
          <p className="text-xs text-gray-500 2xl:text-sm">Total Area</p>
          <div className="mt-2 space-y-2">
            {areaBreakdown.length > 0 ? areaBreakdown.map(area => (
              <div key={area.key}>
                <p className="text-2xl font-bold text-yellow-700 2xl:text-3xl">
                  {area.total.toFixed(2)} <span className="text-sm font-semibold uppercase 2xl:text-base">{area.short}</span>
                </p>
                <p className="text-xs text-gray-500 2xl:text-sm">{area.label} total</p>
              </div>
            )) : (
              <div>
                <p className="text-2xl font-bold text-yellow-700 2xl:text-3xl">0.00 <span className="text-sm font-semibold uppercase 2xl:text-base">ha</span></p>
                <p className="text-xs text-gray-500 2xl:text-sm">No field area added yet</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <FarmFormModal
        open={showForm}
        onClose={() => { setShowForm(false); setEditId(null); }}
        title={editId ? 'Edit Field' : 'Add New Field'}
      >
        <form onSubmit={handleSubmit} className="space-y-5">
            {/* Basic Info */}
            <div>
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Basic Information</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Field Name *</label>
                  <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]"
                    placeholder="e.g. North Field, River Plot" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Area *</label>
                  <div className="flex gap-2">
                    <input required type="number" min="0" step="0.01" value={form.area} onChange={e => setForm({ ...form, area: e.target.value })}
                      className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]" placeholder="0.00" />
                    <select value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value as 'hectares' | 'acres' })}
                      className="border border-gray-200 rounded-lg px-2 py-2 text-sm focus:outline-none focus:border-[#4a7c2a] bg-white">
                      <option value="hectares">Hectares</option>
                      <option value="acres">Acres</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Soil & Irrigation */}
            <div>
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Soil & Irrigation</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Soil Type</label>
                  <select value={form.soilType} onChange={e => setForm({ ...form, soilType: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#4a7c2a]">
                    <option value="">— Select soil type —</option>
                    {soilTypes.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Irrigation Type</label>
                  <div className="grid grid-cols-2 gap-2">
                    {irrigationTypes.map(it => (
                      <button type="button" key={it.value}
                        onClick={() => setForm({ ...form, irrigationType: it.value as Field['irrigationType'] })}
                        className={`border rounded-lg px-3 py-2 text-xs font-medium transition-colors ${form.irrigationType === it.value ? 'bg-[#2d5016] text-white border-[#2d5016]' : 'border-gray-200 text-gray-600 hover:border-[#4a7c2a]'}`}>
                        {it.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Location */}
            <div>
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Location</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Latitude</label>
                  <input type="number" step="0.000001" value={form.latitude} onChange={e => setForm({ ...form, latitude: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]"
                    placeholder="27.7172" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Longitude</label>
                  <input type="number" step="0.000001" value={form.longitude} onChange={e => setForm({ ...form, longitude: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]"
                    placeholder="85.3240" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Location Name</label>
                  <input value={form.locationName} onChange={e => setForm({ ...form, locationName: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]"
                    placeholder="e.g. Kathmandu, Bagmati, Nepal" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Address / Village</label>
                  <input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]"
                    placeholder="e.g. Bharatpur-10, Chitwan" />
                </div>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Notes</label>
              <textarea rows={2} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a] resize-none"
                placeholder="Any additional notes about this field..." />
            </div>

            <div className="flex gap-3 justify-end pt-1">
              <button type="button" onClick={() => { setShowForm(false); setEditId(null); }}
                className="px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
              <button type="submit" disabled={saving}
                className="px-5 py-2 bg-[#2d5016] text-white rounded-lg text-sm font-medium hover:bg-[#4a7c2a] disabled:opacity-50">
                {saving ? 'Saving...' : editId ? 'Update Field' : 'Add Field'}
              </button>
            </div>
        </form>
      </FarmFormModal>

      {/* Fields List */}
      <div>
        <h2 className="text-[#2d5016] font-bold text-base mb-3">Your Fields</h2>
        {loading ? (
          <div className="flex justify-center py-12 text-4xl animate-bounce">🏡</div>
        ) : fields.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center">
            <div className="text-5xl mb-4">🏡</div>
            <p className="text-gray-600 font-medium">No fields added yet.</p>
            <p className="text-gray-400 text-sm mt-1">Click "Add Field" to register your first land parcel.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {fields.map(f => (
              <div key={f._id} className="bg-white border border-gray-200 rounded-2xl shadow-sm">
                <div
                  className="flex cursor-pointer flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                  onClick={() => setExpandedField(expandedField === f._id ? null : f._id)}>
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center text-2xl">🏡</div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-gray-800">{f.name}</h3>
                        {!f.isActive && <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">Inactive</span>}
                      </div>
                      <p className="text-sm text-gray-500">{f.area} {f.unit}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {f.soilType && <span className="text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full">{f.soilType}</span>}
                    {f.irrigationType && <span className="text-xs bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full capitalize">{f.irrigationType}</span>}
                    <button onClick={e => { e.stopPropagation(); handleEdit(f); }} className="text-gray-400 hover:text-[#2d5016] p-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                    <button onClick={e => { e.stopPropagation(); handleDelete(f._id); }} className="text-gray-400 hover:text-red-500 p-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                    <svg className={`w-4 h-4 text-gray-400 transition-transform ${expandedField === f._id ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
                {expandedField === f._id && (
                  <div className="grid grid-cols-1 gap-4 rounded-b-2xl border-t border-gray-100 bg-gray-50 p-5 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <p className="text-xs text-gray-400">Soil Type</p>
                      <p className="text-sm font-semibold text-gray-700">{f.soilType || '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400">Irrigation</p>
                      <p className="text-sm font-semibold text-gray-700 capitalize">{f.irrigationType || '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400">Area</p>
                      <p className="text-sm font-semibold text-gray-700">{f.area} {f.unit}</p>
                    </div>
                    {(f.location?.name || f.location?.address) && (
                      <div className="sm:col-span-2">
                        <p className="text-xs text-gray-400">Location</p>
                        <p className="text-sm font-semibold text-gray-700">📍 {f.location.name || f.location.address}</p>
                        {f.location.name && f.location.address && f.location.name !== f.location.address && (
                          <p className="mt-0.5 text-xs text-gray-500">{f.location.address}</p>
                        )}
                      </div>
                    )}
                    {(f.location?.latitude || f.location?.longitude) && (
                      <div>
                        <p className="text-xs text-gray-400">Coordinates</p>
                        <p className="text-sm font-semibold text-gray-700">
                          {f.location.latitude != null && f.location.longitude != null
                            ? formatCoordinateLocation(f.location.latitude, f.location.longitude, f.location.name)
                            : `${f.location.latitude || ''}${f.location.longitude || ''}`}
                        </p>
                      </div>
                    )}
                    {f.notes && (
                      <div className="sm:col-span-3">
                        <p className="text-xs text-gray-400">Notes</p>
                        <p className="text-sm text-gray-600">{f.notes}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default FarmResources;

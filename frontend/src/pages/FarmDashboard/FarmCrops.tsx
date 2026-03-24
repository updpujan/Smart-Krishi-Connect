import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { Crop, Field } from '../../types';

const statusColors: Record<string, string> = {
  planted:    'bg-green-100 text-green-700 border-green-300',
  growing:    'bg-emerald-100 text-emerald-700 border-emerald-300',
  harvesting: 'bg-yellow-100 text-yellow-700 border-yellow-300',
  harvested:  'bg-gray-100 text-gray-600 border-gray-300',
  failed:     'bg-red-100 text-red-700 border-red-300',
};

const statusIcons: Record<string, string> = {
  planted:    '🌱',
  growing:    '🌿',
  harvesting: '🌾',
  harvested:  '✅',
  failed:     '❌',
};

const formatDateInputValue = (date: Date) => date.toISOString().slice(0, 10);

type CropFormUnit = 'hectares' | 'acres';
type CropFormStatus = 'planted' | 'growing' | 'harvesting' | 'harvested' | 'failed';

interface CropForm {
  name: string;
  variety: string;
  field: string;
  plantingDate: string;
  expectedHarvestDate: string;
  actualHarvestDate: string;
  area: string;
  unit: CropFormUnit;
  status: CropFormStatus;
  yield: string;
  yieldUnit: 'kg' | 'tons';
  notes: string;
}

const emptyForm: CropForm = {
  name: '',
  variety: '',
  field: '',
  plantingDate: '',
  expectedHarvestDate: '',
  actualHarvestDate: '',
  area: '',
  unit: 'hectares',
  status: 'planted',
  yield: '',
  yieldUnit: 'kg',
  notes: '',
};

const FarmCrops: React.FC = () => {
  const [crops, setCrops] = useState<Crop[]>([]);
  const [fields, setFields] = useState<Field[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [cropsRes, fieldsRes] = await Promise.all([
        api.get('/farm/crops'),
        api.get('/farm/fields'),
      ]);
      if (cropsRes.data.success) setCrops(cropsRes.data.data || []);
      if (fieldsRes.data.success) setFields(fieldsRes.data.data || []);
    } catch {
      // silently handle
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        area: Number(form.area),
        actualHarvestDate: form.status === 'harvested' ? form.actualHarvestDate || formatDateInputValue(new Date()) : undefined,
        yield: form.status === 'harvested' && form.yield !== '' ? Number(form.yield) : undefined,
        yieldUnit: form.status === 'harvested' && form.yield !== '' ? form.yieldUnit : undefined,
      };
      if (editId) {
        await api.put(`/farm/crops/${editId}`, payload);
      } else {
        await api.post('/farm/crops', payload);
      }
      setShowForm(false);
      setForm(emptyForm);
      setEditId(null);
      fetchData();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save crop.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (crop: Crop) => {
    setEditId(crop._id);
    setForm({
      name: crop.name,
      variety: crop.variety || '',
      field: typeof crop.field === 'string' ? crop.field : (crop.field as Field)?._id || '',
      plantingDate: crop.plantingDate?.slice(0, 10) || '',
      expectedHarvestDate: crop.expectedHarvestDate?.slice(0, 10) || '',
      actualHarvestDate: crop.actualHarvestDate?.slice(0, 10) || '',
      area: String(crop.area),
      unit: crop.unit,
      status: crop.status,
      yield: crop.yield != null ? String(crop.yield) : '',
      yieldUnit: crop.yieldUnit || 'kg',
      notes: crop.notes || '',
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this crop?')) return;
    try {
      await api.delete(`/farm/crops/${id}`);
      fetchData();
    } catch {
      // silently handle
    }
  };

  const fieldName = (fieldRef: string | Field) => {
    if (typeof fieldRef === 'string') {
      return fields.find(f => f._id === fieldRef)?.name || fieldRef;
    }
    return fieldRef?.name || '—';
  };

  const isLockedCrop = (status: Crop['status']) => status === 'harvested' || status === 'failed';

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#2d5016] flex items-center gap-2">🌾 My Crops</h1>
          <p className="text-gray-500 text-sm mt-1">Track all your crops and their growing stages.</p>
        </div>
        <button
          onClick={() => { setShowForm(true); setEditId(null); setForm(emptyForm); }}
          className="flex items-center gap-2 bg-[#2d5016] text-white px-4 py-2 rounded-lg hover:bg-[#4a7c2a] transition-colors text-sm font-medium"
        >
          <span className="text-base">+</span> Add Crop
        </button>
      </div>

      {/* Add/Edit Form */}
      {showForm && (
        <div className="bg-white border border-green-200 rounded-2xl shadow-sm p-6">
          <h2 className="text-lg font-bold text-[#2d5016] mb-4">{editId ? 'Edit Crop' : 'Add New Crop'}</h2>
          {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm mb-4">{error}</div>}
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Crop Name *</label>
              <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]"
                placeholder="e.g. Rice, Wheat, Maize" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Variety</label>
              <input value={form.variety} onChange={e => setForm({ ...form, variety: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]"
                placeholder="e.g. IR-64, HD-2967" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Field</label>
              <select value={form.field} onChange={e => setForm({ ...form, field: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a] bg-white">
                <option value="">— Select field —</option>
                {fields.map(f => <option key={f._id} value={f._id}>{f.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Status</label>
              <select
                value={form.status}
                onChange={e => {
                  const nextStatus = e.target.value as CropFormStatus;
                  setForm(prev => ({
                    ...prev,
                    status: nextStatus,
                    actualHarvestDate: nextStatus === 'harvested' ? prev.actualHarvestDate || formatDateInputValue(new Date()) : '',
                    yield: nextStatus === 'harvested' ? prev.yield : '',
                    yieldUnit: nextStatus === 'harvested' ? prev.yieldUnit : 'kg',
                  }));
                }}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a] bg-white">
                {['planted', 'growing', 'harvesting', 'harvested', 'failed'].map(s =>
                  <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Planting Date *</label>
              <input required type="date" value={form.plantingDate} onChange={e => setForm({ ...form, plantingDate: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Expected Harvest Date</label>
              <input type="date" value={form.expectedHarvestDate} onChange={e => setForm({ ...form, expectedHarvestDate: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Area *</label>
              <div className="flex gap-2">
                <input required type="number" min="0" step="0.01" value={form.area} onChange={e => setForm({ ...form, area: e.target.value })}
                  className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]"
                  placeholder="0.0" />
                <select value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value as 'hectares' | 'acres' })}
                  className="border border-gray-200 rounded-lg px-2 py-2 text-sm focus:outline-none focus:border-[#4a7c2a] bg-white">
                  <option value="hectares">ha</option>
                  <option value="acres">acres</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Notes</label>
              <input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]"
                placeholder="Optional notes" />
            </div>
            {form.status === 'harvested' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Actual Harvest Date *</label>
                  <input
                    required={form.status === 'harvested'}
                    type="date"
                    value={form.actualHarvestDate}
                    onChange={e => setForm({ ...form, actualHarvestDate: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Yield *</label>
                  <div className="flex gap-2">
                    <input
                      required={form.status === 'harvested'}
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.yield}
                      onChange={e => setForm({ ...form, yield: e.target.value })}
                      className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]"
                      placeholder="e.g. 2500"
                    />
                    <select
                      value={form.yieldUnit}
                      onChange={e => setForm({ ...form, yieldUnit: e.target.value as 'kg' | 'tons' })}
                      className="border border-gray-200 rounded-lg px-2 py-2 text-sm focus:outline-none focus:border-[#4a7c2a] bg-white"
                    >
                      <option value="kg">kg</option>
                      <option value="tons">tons</option>
                    </select>
                  </div>
                </div>
              </>
            )}
            <div className="sm:col-span-2 flex gap-3 justify-end pt-2">
              <button type="button" onClick={() => { setShowForm(false); setEditId(null); }}
                className="px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
              <button type="submit" disabled={saving}
                className="px-5 py-2 bg-[#2d5016] text-white rounded-lg text-sm font-medium hover:bg-[#4a7c2a] disabled:opacity-50">
                {saving ? 'Saving...' : editId ? 'Update Crop' : 'Add Crop'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Crops Table */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="text-center">
            <div className="text-4xl mb-3 animate-bounce">🌾</div>
            <p className="text-gray-500 text-sm">Loading crops...</p>
          </div>
        </div>
      ) : crops.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center">
          <div className="text-5xl mb-4">🌱</div>
          <p className="text-gray-600 font-medium">No crops added yet</p>
          <p className="text-gray-400 text-sm mt-1">Click "Add Crop" to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {crops.map(crop => (
            <div key={crop._id} className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center text-2xl shrink-0">
                    {statusIcons[crop.status] || '🌱'}
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-800">{crop.name}</h3>
                    {crop.variety && <p className="text-xs text-gray-500">Variety: {crop.variety}</p>}
                    <p className="text-xs text-gray-400 mt-0.5">Field: {fieldName(crop.field)} · {crop.area} {crop.unit}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-xs font-semibold px-3 py-1 rounded-full border ${statusColors[crop.status] || 'bg-gray-100 text-gray-600'}`}>
                    {crop.status.charAt(0).toUpperCase() + crop.status.slice(1)}
                  </span>
                  {isLockedCrop(crop.status) && (
                    <span className="text-[11px] font-medium text-gray-400 bg-gray-100 border border-gray-200 px-2 py-1 rounded-full">
                      Locked
                    </span>
                  )}
                  <button
                    onClick={() => handleEdit(crop)}
                    disabled={isLockedCrop(crop.status)}
                    title={isLockedCrop(crop.status) ? 'Harvested and failed crops can no longer be edited.' : 'Edit crop'}
                    className={`p-1 ${isLockedCrop(crop.status) ? 'text-gray-300 cursor-not-allowed' : 'text-gray-400 hover:text-[#2d5016]'}`}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </button>
                  <button onClick={() => handleDelete(crop._id)} className="text-gray-400 hover:text-red-500 p-1">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="text-center bg-green-50 rounded-xl p-2">
                  <p className="text-xs text-gray-400">Planted</p>
                  <p className="text-xs font-semibold text-[#2d5016]">{crop.plantingDate ? new Date(crop.plantingDate).toLocaleDateString() : '—'}</p>
                </div>
                <div className="text-center bg-yellow-50 rounded-xl p-2">
                  <p className="text-xs text-gray-400">Harvest</p>
                  <p className="text-xs font-semibold text-yellow-700">{crop.expectedHarvestDate ? new Date(crop.expectedHarvestDate).toLocaleDateString() : '—'}</p>
                </div>
                <div className="text-center bg-blue-50 rounded-xl p-2">
                  <p className="text-xs text-gray-400">Actual Harvest</p>
                  <p className="text-xs font-semibold text-blue-700">{crop.actualHarvestDate ? new Date(crop.actualHarvestDate).toLocaleDateString() : '—'}</p>
                </div>
                <div className="text-center bg-emerald-50 rounded-xl p-2">
                  <p className="text-xs text-gray-400">Yield</p>
                  <p className="text-xs font-semibold text-emerald-700">{crop.yield ? `${crop.yield} ${crop.yieldUnit || 'kg'}` : '—'}</p>
                </div>
              </div>
              {crop.notes && <p className="mt-3 text-xs text-gray-400 bg-gray-50 rounded-lg p-2">📝 {crop.notes}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default FarmCrops;

import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { Field } from '../../types';
import FarmFormModal from '../../components/Farm/FarmFormModal';
import { confirmDialog } from '@/lib/confirm-dialog';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';

interface SoilTest {
  _id: string;
  field?: string | Field;
  testDate: string;
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  ph: number;
  organicMatter?: number;
  moisture?: number;
  recommendations?: string;
  notes?: string;
  createdAt: string;
}

const PHLabel = (ph: number) => {
  if (ph < 5.5) return { label: 'Acidic', color: 'text-red-600', bg: 'bg-red-50' };
  if (ph < 6.5) return { label: 'Slightly Acidic', color: 'text-orange-600', bg: 'bg-orange-50' };
  if (ph <= 7.5) return { label: 'Neutral (Ideal)', color: 'text-green-600', bg: 'bg-green-50' };
  if (ph <= 8.5) return { label: 'Alkaline', color: 'text-blue-600', bg: 'bg-blue-50' };
  return { label: 'Strongly Alkaline', color: 'text-purple-600', bg: 'bg-purple-50' };
};

const NPKBar: React.FC<{ label: string; value: number; max: number; color: string }> = ({ label, value, max, color }) => (
  <div>
    <div className="flex justify-between text-xs mb-1">
      <span className="font-semibold text-gray-600">{label}</span>
      <span className="text-gray-500">{value} mg/kg</span>
    </div>
    <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min((value / max) * 100, 100)}%` }} />
    </div>
  </div>
);

const emptyForm = {
  field: '',
  testDate: new Date().toISOString().slice(0, 10),
  nitrogen: '',
  phosphorus: '',
  potassium: '',
  ph: '',
  organicMatter: '',
  moisture: '',
  recommendations: '',
  notes: '',
};

const FarmSoil: React.FC = () => {
  const [tests, setTests] = useState<SoilTest[]>([]);
  const [fields, setFields] = useState<Field[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [soilResult, fieldsResult] = await Promise.allSettled([
        api.get('/farm/soil'),
        api.get('/farm/fields'),
      ]);

      if (soilResult.status === 'fulfilled' && soilResult.value.data.success) {
        setTests(soilResult.value.data.data || []);
      } else {
        setTests([]);
      }

      if (fieldsResult.status === 'fulfilled' && fieldsResult.value.data.success) {
        setFields(fieldsResult.value.data.data || []);
      } else {
        setFields([]);
        showErrorToast('Could not load your farm fields. Please refresh the page.');
      }
    } catch {
      showErrorToast('Could not load soil data right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/farm/soil', {
        ...form,
        nitrogen: Number(form.nitrogen),
        phosphorus: Number(form.phosphorus),
        potassium: Number(form.potassium),
        ph: Number(form.ph),
        organicMatter: form.organicMatter ? Number(form.organicMatter) : undefined,
        moisture: form.moisture ? Number(form.moisture) : undefined,
      });
      setShowForm(false);
      setForm(emptyForm);
      showSuccessToast('Soil test saved successfully.');
      fetchData();
    } catch (err: any) {
      showErrorToast(err?.response?.data?.message || 'Failed to save soil test.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!(await confirmDialog({
      title: 'Delete this soil test record?',
      description: 'The saved soil test entry will be removed.',
      confirmLabel: 'Delete record',
      variant: 'destructive',
    }))) return;
    try {
      await api.delete(`/farm/soil/${id}`);
      showSuccessToast('Soil test deleted successfully.');
      fetchData();
    } catch {
      // silently handle
    }
  };

  const latest = tests[0];
  const fieldName = (ref: string | Field | undefined) => {
    if (!ref) return '—';
    if (typeof ref === 'string') return fields.find(f => f._id === ref)?.name || ref;
    return ref.name;
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#2d5016] flex items-center gap-2">🪨 Soil & Tests</h1>
          <p className="text-gray-500 text-sm mt-1">Monitor soil health, NPK levels, and pH for optimal crop growth.</p>
        </div>
        <button
          onClick={() => {
            setForm(emptyForm);
            setShowForm(true);
          }}
          className="flex items-center gap-2 bg-[#2d5016] text-white px-4 py-2 rounded-lg hover:bg-[#4a7c2a] transition-colors text-sm font-medium"
        >
          <span className="text-base">+</span> Log Soil Test
        </button>
      </div>

      {/* Latest Soil Health Summary */}
      {latest && (
        <div className="bg-white border border-green-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-[#2d5016]">Latest Soil Health</h2>
            <span className="text-xs text-gray-400">{new Date(latest.testDate).toLocaleDateString()} · {fieldName(latest.field)}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {/* NPK Bars */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">NPK Levels</h3>
              <NPKBar label="Nitrogen (N)" value={latest.nitrogen} max={300} color="bg-blue-500" />
              <NPKBar label="Phosphorus (P)" value={latest.phosphorus} max={150} color="bg-orange-400" />
              <NPKBar label="Potassium (K)" value={latest.potassium} max={400} color="bg-purple-500" />
            </div>
            {/* pH and other */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Other Parameters</h3>
              <div className={`rounded-xl p-3 ${PHLabel(latest.ph).bg}`}>
                <div className="flex justify-between">
                  <span className="text-sm font-semibold text-gray-700">pH Level</span>
                  <span className={`text-sm font-bold ${PHLabel(latest.ph).color}`}>{latest.ph}</span>
                </div>
                <p className={`text-xs mt-1 ${PHLabel(latest.ph).color}`}>{PHLabel(latest.ph).label}</p>
                <div className="mt-2 h-2 bg-gradient-to-r from-red-400 via-green-400 to-purple-400 rounded-full relative">
                  <div
                    className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-white border-2 border-gray-700 rounded-full shadow"
                    style={{ left: `${((latest.ph - 3) / 11) * 100}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>3 (Acidic)</span><span>7 (Neutral)</span><span>14 (Alkaline)</span>
                </div>
              </div>
              {latest.organicMatter != null && (
                <div className="bg-amber-50 rounded-xl p-3">
                  <div className="flex justify-between">
                    <span className="text-sm font-semibold text-gray-700">Organic Matter</span>
                    <span className="text-sm font-bold text-amber-700">{latest.organicMatter}%</span>
                  </div>
                  <p className="text-xs text-amber-600 mt-1">{latest.organicMatter >= 3 ? 'Good — healthy soil' : latest.organicMatter >= 1.5 ? 'Moderate — can be improved' : 'Low — add compost/manure'}</p>
                </div>
              )}
              {latest.moisture != null && (
                <div className="bg-cyan-50 rounded-xl p-3">
                  <div className="flex justify-between">
                    <span className="text-sm font-semibold text-gray-700">Soil Moisture</span>
                    <span className="text-sm font-bold text-cyan-700">{latest.moisture}%</span>
                  </div>
                </div>
              )}
            </div>
          </div>
          {latest.recommendations && (
            <div className="mt-4 bg-green-50 border border-green-200 rounded-xl p-3">
              <p className="text-xs font-semibold text-green-700 mb-1">💡 Recommendations</p>
              <p className="text-sm text-green-800">{latest.recommendations}</p>
            </div>
          )}
        </div>
      )}

      <FarmFormModal
        open={showForm}
        onClose={() => { setShowForm(false); setForm(emptyForm); }}
        title="Log Soil Test"
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Field</label>
              <select value={form.field} onChange={e => setForm({ ...form, field: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a] bg-white">
                <option value="">— Select Field —</option>
                {fields.map(f => <option key={f._id} value={f._id}>{f.name}</option>)}
              </select>
              {fields.length === 0 && (
                <p className="text-xs text-amber-600 mt-1">No farm fields found yet. Add a field first in Farm Details.</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Test Date *</label>
              <input required type="date" value={form.testDate} onChange={e => setForm({ ...form, testDate: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]" />
            </div>
            {[
              { key: 'nitrogen', label: 'Nitrogen (N) mg/kg', required: true },
              { key: 'phosphorus', label: 'Phosphorus (P) mg/kg', required: true },
              { key: 'potassium', label: 'Potassium (K) mg/kg', required: true },
              { key: 'ph', label: 'pH Level (0–14)', required: true },
              { key: 'organicMatter', label: 'Organic Matter %', required: false },
              { key: 'moisture', label: 'Moisture %', required: false },
            ].map(({ key, label, required }) => (
              <div key={key}>
                <label className="block text-xs font-semibold text-gray-600 mb-1">{label}{required ? ' *' : ''}</label>
                <input required={required} type="number" step="0.01" min="0"
                  value={(form as any)[key]} onChange={e => setForm({ ...form, [key]: e.target.value })}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]"
                  placeholder="0.0" />
              </div>
            ))}
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-600 mb-1">Recommendations</label>
              <textarea rows={2} value={form.recommendations} onChange={e => setForm({ ...form, recommendations: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a] resize-none"
                placeholder="e.g. Apply urea fertilizer, add lime to adjust pH..." />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-gray-600 mb-1">Notes</label>
              <input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#4a7c2a]"
                placeholder="Additional notes" />
            </div>
            <div className="sm:col-span-2 flex gap-3 justify-end pt-2">
              <button type="button" onClick={() => { setShowForm(false); setForm(emptyForm); }}
                className="px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
              <button type="submit" disabled={saving}
                className="px-5 py-2 bg-[#2d5016] text-white rounded-lg text-sm font-medium hover:bg-[#4a7c2a] disabled:opacity-50">
                {saving ? 'Saving...' : 'Save Test'}
              </button>
            </div>
        </form>
      </FarmFormModal>

      {/* Test History */}
      <div>
        <h2 className="text-[#2d5016] font-bold text-base mb-3">Test History</h2>
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="text-3xl animate-bounce">🪨</div>
          </div>
        ) : tests.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
            <div className="text-4xl mb-3">🪨</div>
            <p className="text-gray-600 font-medium">No soil tests logged yet</p>
            <p className="text-gray-400 text-sm mt-1">Click "Log Soil Test" to start tracking soil health.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {tests.map(test => {
              const phInfo = PHLabel(test.ph);
              return (
                <div key={test._id} className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="font-semibold text-gray-800">{new Date(test.testDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
                      <p className="text-xs text-gray-400">Field: {fieldName(test.field)}</p>
                    </div>
                    <button onClick={() => handleDelete(test._id)} className="text-gray-300 hover:text-red-500 p-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {[
                      { label: 'N', value: `${test.nitrogen}`, unit: 'mg/kg', color: 'bg-blue-50 text-blue-700' },
                      { label: 'P', value: `${test.phosphorus}`, unit: 'mg/kg', color: 'bg-orange-50 text-orange-700' },
                      { label: 'K', value: `${test.potassium}`, unit: 'mg/kg', color: 'bg-purple-50 text-purple-700' },
                      { label: 'pH', value: `${test.ph}`, unit: phInfo.label, color: `${phInfo.bg} ${phInfo.color}` },
                      test.organicMatter != null ? { label: 'OM', value: `${test.organicMatter}`, unit: '%', color: 'bg-amber-50 text-amber-700' } : null,
                      test.moisture != null ? { label: 'H₂O', value: `${test.moisture}`, unit: '%', color: 'bg-cyan-50 text-cyan-700' } : null,
                    ].filter(Boolean).map((item, i) => (
                      <div key={i} className={`rounded-xl p-2 text-center ${(item as any).color}`}>
                        <p className="text-xs font-bold">{(item as any).label}</p>
                        <p className="text-sm font-bold">{(item as any).value}</p>
                        <p className="text-xs opacity-70 truncate">{(item as any).unit}</p>
                      </div>
                    ))}
                  </div>
                  {test.recommendations && (
                    <div className="mt-3 text-xs bg-green-50 text-green-700 rounded-lg p-2">
                      💡 {test.recommendations}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default FarmSoil;

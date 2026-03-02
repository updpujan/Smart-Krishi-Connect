import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import Message from '../../components/Message';
import { CustomField } from '../../types';

const CreateJob: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    city: '',
    district: '',
    salaryType: 'negotiable' as 'negotiable' | 'amount' | 'both',
    salaryAmount: '',
    salaryCurrency: 'NPR',
    deadline: '',
  });
  const [categories, setCategories] = useState<string[]>([]);
  const [categoryInput, setCategoryInput] = useState('');
  const [requirements, setRequirements] = useState<string[]>([]);
  const [requirementInput, setRequirementInput] = useState('');
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  // Check if user has the right role
  if (!user?.roles?.includes('farmer') && !user?.roles?.includes('organization')) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <h2>Access Denied</h2>
        <p>Only farmers and organizations can create job posts.</p>
      </div>
    );
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // Category tag management
  const addCategory = () => {
    const trimmed = categoryInput.trim();
    if (trimmed && !categories.includes(trimmed)) {
      setCategories([...categories, trimmed]);
      setCategoryInput('');
    }
  };

  const removeCategory = (index: number) => {
    setCategories(categories.filter((_, i) => i !== index));
  };

  // Requirements management
  const addRequirement = () => {
    const trimmed = requirementInput.trim();
    if (trimmed && !requirements.includes(trimmed)) {
      setRequirements([...requirements, trimmed]);
      setRequirementInput('');
    }
  };

  const removeRequirement = (index: number) => {
    setRequirements(requirements.filter((_, i) => i !== index));
  };

  // Custom fields management
  const addCustomField = () => {
    setCustomFields([...customFields, { label: '', type: 'text', required: false }]);
  };

  const updateCustomField = (index: number, field: Partial<CustomField>) => {
    const updated = [...customFields];
    updated[index] = { ...updated[index], ...field };
    setCustomFields(updated);
  };

  const removeCustomField = (index: number) => {
    setCustomFields(customFields.filter((_, i) => i !== index));
  };

  const addDropdownOption = (fieldIndex: number) => {
    const updated = [...customFields];
    if (!updated[fieldIndex].options) updated[fieldIndex].options = [];
    updated[fieldIndex].options!.push('');
    setCustomFields(updated);
  };

  const updateDropdownOption = (fieldIndex: number, optionIndex: number, value: string) => {
    const updated = [...customFields];
    if (updated[fieldIndex].options) {
      updated[fieldIndex].options![optionIndex] = value;
      setCustomFields(updated);
    }
  };

  const removeDropdownOption = (fieldIndex: number, optionIndex: number) => {
    const updated = [...customFields];
    if (updated[fieldIndex].options) {
      updated[fieldIndex].options = updated[fieldIndex].options!.filter((_, i) => i !== optionIndex);
      setCustomFields(updated);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    if (categories.length === 0) {
      setMessage({ type: 'error', text: 'Please add at least one category' });
      setLoading(false);
      return;
    }

    try {
      const salary: any = { type: formData.salaryType, currency: formData.salaryCurrency };
      if (formData.salaryType === 'amount' || formData.salaryType === 'both') {
        salary.amount = Number(formData.salaryAmount);
      }

      await api.post('/jobs', {
        title: formData.title,
        description: formData.description,
        category: categories,
        location: { city: formData.city, district: formData.district },
        salary,
        requirements,
        customFields: customFields.filter(f => f.label.trim() !== ''),
        deadline: formData.deadline || undefined,
      });

      setMessage({ type: 'success', text: 'Job posted successfully!' });
      setTimeout(() => navigate('/job-portal/my-jobs'), 1500);
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to create job',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '2rem' }}>
      <h1 style={{ marginBottom: '1.5rem', fontSize: '1.8rem', fontWeight: '700' }}>Create Job Post</h1>

      {message && <Message type={message.type} message={message.text} onClose={() => setMessage(null)} />}

      <form onSubmit={handleSubmit}>
        {/* Title */}
        <div style={{ marginBottom: '1.2rem' }}>
          <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600' }}>Job Title *</label>
          <input
            type="text"
            name="title"
            value={formData.title}
            onChange={handleChange}
            required
            style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem' }}
          />
        </div>

        {/* Description */}
        <div style={{ marginBottom: '1.2rem' }}>
          <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600' }}>Description *</label>
          <textarea
            name="description"
            value={formData.description}
            onChange={handleChange}
            required
            rows={5}
            style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem', resize: 'vertical' }}
          />
        </div>

        {/* Categories (tags) */}
        <div style={{ marginBottom: '1.2rem' }}>
          <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600' }}>Categories *</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
            {categories.map((cat, i) => (
              <span key={i} style={{ background: '#e8f5e9', color: '#2e7d32', padding: '0.3rem 0.7rem', borderRadius: '20px', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                {cat}
                <button type="button" onClick={() => removeCategory(i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#c62828', fontWeight: 'bold', fontSize: '1rem' }}>×</button>
              </span>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              type="text"
              value={categoryInput}
              onChange={(e) => setCategoryInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCategory(); } }}
              placeholder="Type a category and press Enter"
              style={{ flex: 1, padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem' }}
            />
            <button type="button" onClick={addCategory} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', background: '#2e7d32', color: 'white', border: 'none', cursor: 'pointer', fontWeight: '600' }}>Add</button>
          </div>
        </div>

        {/* Location */}
        <div style={{ marginBottom: '1.2rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600' }}>City</label>
            <input type="text" name="city" value={formData.city} onChange={handleChange} style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem' }} />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600' }}>District</label>
            <input type="text" name="district" value={formData.district} onChange={handleChange} style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem' }} />
          </div>
        </div>

        {/* Salary */}
        <div style={{ marginBottom: '1.2rem' }}>
          <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600' }}>Salary</label>
          <select
            name="salaryType"
            value={formData.salaryType}
            onChange={handleChange}
            style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem', marginBottom: '0.5rem' }}
          >
            <option value="negotiable">Negotiable</option>
            <option value="amount">Amount</option>
            <option value="both">Both (Amount + Negotiable)</option>
          </select>
          {(formData.salaryType === 'amount' || formData.salaryType === 'both') && (
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.5rem', marginTop: '0.5rem' }}>
              <input
                type="number"
                name="salaryAmount"
                value={formData.salaryAmount}
                onChange={handleChange}
                placeholder="Enter amount"
                style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem' }}
              />
              <select name="salaryCurrency" value={formData.salaryCurrency} onChange={handleChange} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem' }}>
                <option value="NPR">NPR</option>
                <option value="USD">USD</option>
              </select>
            </div>
          )}
        </div>

        {/* Requirements */}
        <div style={{ marginBottom: '1.2rem' }}>
          <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600' }}>Requirements</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
            {requirements.map((req, i) => (
              <span key={i} style={{ background: '#e3f2fd', color: '#1565c0', padding: '0.3rem 0.7rem', borderRadius: '20px', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                {req}
                <button type="button" onClick={() => removeRequirement(i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#c62828', fontWeight: 'bold', fontSize: '1rem' }}>×</button>
              </span>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              type="text"
              value={requirementInput}
              onChange={(e) => setRequirementInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addRequirement(); } }}
              placeholder="Type a requirement and press Enter"
              style={{ flex: 1, padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem' }}
            />
            <button type="button" onClick={addRequirement} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', background: '#1565c0', color: 'white', border: 'none', cursor: 'pointer', fontWeight: '600' }}>Add</button>
          </div>
        </div>

        {/* Deadline */}
        <div style={{ marginBottom: '1.2rem' }}>
          <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600' }}>Application Deadline</label>
          <input type="date" name="deadline" value={formData.deadline} onChange={handleChange} style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #ccc', fontSize: '1rem' }} />
        </div>

        {/* Custom Fields */}
        <div style={{ marginBottom: '1.5rem' }}>
          <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600' }}>Custom Application Fields</label>
          <p style={{ color: '#666', fontSize: '0.85rem', marginBottom: '0.5rem' }}>Add custom fields that applicants must fill when applying (e.g. "Why do you want this job?")</p>

          {customFields.map((field, i) => (
            <div key={i} style={{ background: '#f5f5f5', padding: '1rem', borderRadius: '8px', marginBottom: '0.5rem', border: '1px solid #e0e0e0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <strong style={{ fontSize: '0.9rem' }}>Field #{i + 1}</strong>
                <button type="button" onClick={() => removeCustomField(i)} style={{ background: '#ef5350', color: 'white', border: 'none', borderRadius: '6px', padding: '0.3rem 0.6rem', cursor: 'pointer', fontSize: '0.8rem' }}>Remove</button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <input
                  type="text"
                  value={field.label}
                  onChange={(e) => updateCustomField(i, { label: e.target.value })}
                  placeholder="Field label (question)"
                  style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #ccc', fontSize: '0.9rem' }}
                />
                <select
                  value={field.type}
                  onChange={(e) => updateCustomField(i, { type: e.target.value as CustomField['type'] })}
                  style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #ccc', fontSize: '0.9rem' }}
                >
                  <option value="text">Text</option>
                  <option value="textarea">Long Text</option>
                  <option value="number">Number</option>
                  <option value="date">Date</option>
                  <option value="file">File Upload</option>
                  <option value="dropdown">Dropdown</option>
                </select>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={field.required} onChange={(e) => updateCustomField(i, { required: e.target.checked })} />
                Required field
              </label>
              {field.type === 'dropdown' && (
                <div style={{ marginTop: '0.5rem' }}>
                  <p style={{ fontSize: '0.8rem', color: '#666', marginBottom: '0.3rem' }}>Dropdown Options:</p>
                  {(field.options || []).map((opt, oi) => (
                    <div key={oi} style={{ display: 'flex', gap: '0.3rem', marginBottom: '0.3rem' }}>
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => updateDropdownOption(i, oi, e.target.value)}
                        placeholder={`Option ${oi + 1}`}
                        style={{ flex: 1, padding: '0.4rem', borderRadius: '6px', border: '1px solid #ccc', fontSize: '0.85rem' }}
                      />
                      <button type="button" onClick={() => removeDropdownOption(i, oi)} style={{ background: 'none', border: 'none', color: '#c62828', cursor: 'pointer', fontWeight: 'bold' }}>×</button>
                    </div>
                  ))}
                  <button type="button" onClick={() => addDropdownOption(i)} style={{ background: '#e8eaf6', color: '#283593', border: 'none', borderRadius: '6px', padding: '0.3rem 0.8rem', cursor: 'pointer', fontSize: '0.8rem', marginTop: '0.2rem' }}>+ Add Option</button>
                </div>
              )}
            </div>
          ))}
          <button type="button" onClick={addCustomField} style={{ background: '#fff3e0', color: '#e65100', border: '1px dashed #e65100', borderRadius: '8px', padding: '0.5rem 1rem', cursor: 'pointer', fontWeight: '600', fontSize: '0.9rem' }}>+ Add Custom Field</button>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading}
          style={{ width: '100%', padding: '0.8rem', borderRadius: '8px', background: loading ? '#aaa' : '#2e7d32', color: 'white', border: 'none', cursor: loading ? 'default' : 'pointer', fontWeight: '700', fontSize: '1.1rem' }}
        >
          {loading ? 'Creating...' : 'Create Job Post'}
        </button>
      </form>
    </div>
  );
};

export default CreateJob;

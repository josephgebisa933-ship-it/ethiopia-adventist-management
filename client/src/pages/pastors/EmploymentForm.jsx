/**
 * EmploymentForm — employ a pastor at an organization.
 * A pastor can hold only one active employment; ending one frees them.
 */
import React, { useEffect, useState } from 'react';
import FormField from '../../components/common/FormField.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import * as pastorsApi from '../../api/pastorsApi.js';
import { getOrgDropdown } from '../../api/organizationsApi.js';
import { EMPLOYMENT_TYPES } from '../../api/pastorsApi.js';

export default function EmploymentForm({ pastor, onSaved, onCancel }) {
  const [form, setForm] = useState({
    org_id: '', position: '', employment_type: 'full_time',
    start_date: new Date().toISOString().slice(0, 10), notes: '',
  });
  const [orgs,   setOrgs]   = useState([]);
  const [error,  setError]  = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getOrgDropdown()
      .then(r => setOrgs(r.data.data || []))
      .catch(() => setOrgs([]));
  }, []);

  const set = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.org_id)    { setError('Employing organization is required.'); return; }
    if (!form.position?.trim()) { setError('Position is required.'); return; }
    setSaving(true); setError('');
    try {
      const r = await pastorsApi.createEmployment({
        pastor_id: pastor.id,
        org_id: form.org_id,
        position: form.position,
        employment_type: form.employment_type,
        start_date: form.start_date,
        notes: form.notes || undefined,
      });
      onSaved(r.data.data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Employment creation failed.');
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {error && <div className="mb-3"><AlertMessage type="error" message={error} onDismiss={() => setError('')} /></div>}

      <div className="alert-amms info" style={{ marginBottom: '1rem', fontSize: '.82rem' }}>
        Employing <strong>{[pastor.first_name, pastor.last_name].join(' ')}</strong>
        {pastor.current_position ? ` — currently: ${pastor.current_position}` : ''}.
        A pastor may hold only one active employment at a time.
      </div>

      <FormField label="Employing Organization" name="org_id" type="select"
        value={form.org_id} onChange={set} required
        options={orgs.map(o => ({ value: o.id, label: o.name }))} />

      <FormField label="Position" name="position" value={form.position} onChange={set}
        required placeholder="e.g. District Pastor, Church Pastor, Department Director" />

      <FormField label="Employment Type" name="employment_type" type="select"
        value={form.employment_type} onChange={set} options={EMPLOYMENT_TYPES} />

      <FormField label="Start Date" name="start_date" type="date"
        value={form.start_date} onChange={set} required />

      <FormField label="Notes" name="notes" type="textarea" value={form.notes} onChange={set} />

      <div className="d-flex gap-2 justify-content-end mt-3">
        <button type="button" className="btn-outline-amms" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn-primary-amms" disabled={saving}>
          {saving ? 'Creating…' : 'Create Employment'}
        </button>
      </div>
    </form>
  );
}

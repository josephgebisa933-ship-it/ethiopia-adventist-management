/**
 * StatusForm — change a member's membership status (suspend, missing, deceased, etc.).
 * Every change is written to the append-only membership history.
 */
import React, { useState } from 'react';
import FormField from '../../components/common/FormField.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import * as membersApi from '../../api/membersApi.js';

const STATUS_OPTIONS = [
  { value: 'active',    label: 'Active (reinstate)' },
  { value: 'missing',   label: 'Missing' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'removed',   label: 'Removed' },
  { value: 'deceased',  label: 'Deceased' },
];

export default function StatusForm({ member, onSaved, onCancel }) {
  const [form, setForm] = useState({ status: '', note: '', event_date: '' });
  const [error, setError]   = useState('');
  const [saving, setSaving] = useState(false);

  const set = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.status) { setError('Select a new status.'); return; }
    setSaving(true); setError('');
    try {
      const r = await membersApi.changeMemberStatus(member.id, {
        status: form.status,
        note: form.note || undefined,
        event_date: form.event_date || undefined,
      });
      onSaved(r.data.data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Status change failed.');
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {error && <div className="mb-3"><AlertMessage type="error" message={error} onDismiss={() => setError('')} /></div>}

      <div className="alert-amms warning" style={{ marginBottom: '1rem', fontSize: '.82rem' }}>
        Current status: <strong>{member.status?.replace(/_/g, ' ')}</strong>. Status changes are permanent
        history entries and cannot be deleted.
      </div>

      <FormField label="New Status" name="status" type="select" value={form.status} onChange={set} required
        options={STATUS_OPTIONS.filter(o => o.value !== member.status)} />

      <FormField label="Event Date" name="event_date" type="date" value={form.event_date} onChange={set}
        hint="Optional — defaults to today." />

      <FormField label="Note" name="note" type="textarea" value={form.note} onChange={set}
        placeholder="Reason or explanation for this change." />

      <div className="d-flex gap-2 justify-content-end mt-3">
        <button type="button" className="btn-outline-amms" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn-primary-amms" disabled={saving}
          style={form.status === 'deceased' || form.status === 'removed' ? { background: 'var(--color-danger, #c62828)' } : undefined}>
          {saving ? 'Saving…' : 'Change Status'}
        </button>
      </div>
    </form>
  );
}

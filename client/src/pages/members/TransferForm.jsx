/**
 * TransferForm — submit a membership transfer request.
 * Destination must be a different church; approval happens separately.
 */
import React, { useEffect, useState } from 'react';
import FormField from '../../components/common/FormField.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import * as membersApi from '../../api/membersApi.js';
import { getOrgDropdown } from '../../api/organizationsApi.js';

export default function TransferForm({ member, onSaved, onCancel }) {
  const [form, setForm]     = useState({ to_org_id: '', reason: '', effective_date: '' });
  const [churches, setChurches] = useState([]);
  const [error,    setError]    = useState('');
  const [saving,   setSaving]   = useState(false);

  useEffect(() => {
    getOrgDropdown()
      .then(r => {
        const orgs = r.data.data.orgs || r.data.data || [];
        setChurches(orgs.filter(o => o.id !== member.church_id));
      })
      .catch(() => setChurches([]));
  }, [member]);

  const set = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.to_org_id) { setError('Destination church is required.'); return; }
    setSaving(true); setError('');
    try {
      const r = await membersApi.requestTransfer({
        membership_id: member.id,
        to_org_id: form.to_org_id,
        reason: form.reason || undefined,
        effective_date: form.effective_date || undefined,
      });
      onSaved(r.data.data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Transfer request failed.');
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {error && <div className="mb-3"><AlertMessage type="error" message={error} onDismiss={() => setError('')} /></div>}

      <div className="alert-amms info" style={{ marginBottom: '1rem', fontSize: '.82rem' }}>
        Transferring <strong>{[member.first_name, member.last_name].join(' ')}</strong> ({member.membership_number})
        from <strong>{member.church_name}</strong>. The request must be approved before the transfer takes effect.
      </div>

      <FormField label="Destination Church" name="to_org_id" type="select"
        value={form.to_org_id} onChange={set} required
        options={churches.map(c => ({ value: c.id, label: c.name }))} />

      <FormField label="Effective Date" name="effective_date" type="date"
        value={form.effective_date} onChange={set} hint="Optional — defaults to the approval date." />

      <FormField label="Reason" name="reason" type="textarea" value={form.reason} onChange={set}
        placeholder="e.g. Relocated to Addis Ababa for work." />

      <div className="d-flex gap-2 justify-content-end mt-3">
        <button type="button" className="btn-outline-amms" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn-primary-amms" disabled={saving}>
          {saving ? 'Submitting…' : 'Submit Request'}
        </button>
      </div>
    </form>
  );
}

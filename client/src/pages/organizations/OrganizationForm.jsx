/**
 * OrganizationForm — create / edit modal form.
 */
import React, { useState, useEffect } from 'react';
import FormField from '../../components/common/FormField.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import * as orgsApi from '../../api/organizationsApi.js';

const EMPTY = {
  name: '', org_type_id: '', parent_org_id: '', code: '',
  address_line: '', city: '', region: '', phone: '',
  email: '', website: '', registration_date: '',
};

export default function OrganizationForm({ initial, onSaved, onCancel }) {
  const isEdit = !!initial?.id;
  const [form,    setForm]    = useState(initial ? { ...EMPTY, ...initial } : EMPTY);
  const [errors,  setErrors]  = useState({});
  const [saving,  setSaving]  = useState(false);
  const [apiErr,  setApiErr]  = useState('');
  const [types,   setTypes]   = useState([]);
  const [parents, setParents] = useState([]);

  useEffect(() => {
    orgsApi.getOrgTypes().then(r => setTypes(r.data.data || [])).catch(() => {});
    orgsApi.getOrgDropdown().then(r => {
      // Exclude self when editing
      const list = (r.data.data || []).filter(o => o.id !== initial?.id);
      setParents(list);
    }).catch(() => {});
  }, []);

  const set = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
    setErrors(e => ({ ...e, [name]: '' }));
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim())    errs.name = 'Name is required.';
    if (!form.org_type_id)    errs.org_type_id = 'Organization type is required.';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true); setApiErr('');
    try {
      const payload = { ...form };
      // Strip empty strings → omit from payload
      Object.keys(payload).forEach(k => { if (payload[k] === '') delete payload[k]; });
      let result;
      if (isEdit) {
        result = await orgsApi.updateOrganization(initial.id, payload);
      } else {
        result = await orgsApi.createOrganization(payload);
      }
      onSaved(result.data.data);
    } catch (err) {
      const msg = err?.response?.data?.errors
        ? err.response.data.errors.map(e => `${e.field}: ${e.message}`).join('; ')
        : err?.response?.data?.message || 'Save failed.';
      setApiErr(msg);
    } finally {
      setSaving(false);
    }
  };

  const typeOpts   = types.map(t => ({ value: t.id, label: t.name }));
  const parentOpts = parents.map(p => ({ value: p.id, label: `${p.name} (${p.org_type_name})` }));

  return (
    <form onSubmit={handleSubmit} noValidate>
      {apiErr && <div className="mb-3"><AlertMessage type="error" message={apiErr} onDismiss={() => setApiErr('')} /></div>}

      <div className="row g-3">
        <div className="col-12">
          <FormField label="Organization Name" name="name" value={form.name}
            onChange={set} error={errors.name} required />
        </div>
        <div className="col-md-6">
          <FormField label="Organization Type" name="org_type_id" type="select"
            value={form.org_type_id} onChange={set} error={errors.org_type_id}
            options={typeOpts} required />
        </div>
        <div className="col-md-6">
          <FormField label="Parent Organization" name="parent_org_id" type="select"
            value={form.parent_org_id || ''} onChange={set}
            options={parentOpts} />
        </div>
        <div className="col-md-6">
          <FormField label="Short Code" name="code" value={form.code || ''}
            onChange={set} placeholder="e.g. EEUM" hint="Optional short identifier." />
        </div>
        <div className="col-md-6">
          <FormField label="Registration Date" name="registration_date" type="date"
            value={form.registration_date ? form.registration_date.toString().split('T')[0] : ''}
            onChange={set} />
        </div>
        <div className="col-12">
          <FormField label="Address" name="address_line" value={form.address_line || ''} onChange={set} />
        </div>
        <div className="col-md-6">
          <FormField label="City" name="city" value={form.city || ''} onChange={set} />
        </div>
        <div className="col-md-6">
          <FormField label="Region / State" name="region" value={form.region || ''} onChange={set} />
        </div>
        <div className="col-md-6">
          <FormField label="Phone" name="phone" type="tel" value={form.phone || ''} onChange={set} />
        </div>
        <div className="col-md-6">
          <FormField label="Email" name="email" type="email" value={form.email || ''} onChange={set} />
        </div>
        <div className="col-12">
          <FormField label="Website" name="website" type="url" value={form.website || ''}
            onChange={set} placeholder="https://" />
        </div>
      </div>

      <div className="d-flex gap-2 justify-content-end mt-4">
        <button type="button" className="btn-outline-amms" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="btn-primary-amms" disabled={saving}>
          {saving ? 'Saving…' : isEdit ? 'Update Organization' : 'Create Organization'}
        </button>
      </div>
    </form>
  );
}

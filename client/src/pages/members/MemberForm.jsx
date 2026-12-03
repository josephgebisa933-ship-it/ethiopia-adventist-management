/**
 * MemberForm — register / edit member modal form.
 * Registration requires church + membership type; edits only person fields.
 */
import React, { useState, useEffect } from 'react';
import FormField from '../../components/common/FormField.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import * as membersApi from '../../api/membersApi.js';
import { getOrgDropdown } from '../../api/organizationsApi.js';

const MEMBERSHIP_TYPES = [
  { value: 'baptism',              label: 'Baptism' },
  { value: 'profession_of_faith',  label: 'Profession of Faith' },
  { value: 'rebaptism',            label: 'Rebaptism' },
  { value: 'transfer',             label: 'Transfer' },
];

const EMPTY = {
  first_name: '', middle_name: '', last_name: '', gender: '',
  date_of_birth: '', phone_primary: '', email: '',
  address_line: '', city: '', region: '',
  org_id: '', membership_type: '', baptism_date: '', baptism_place: '',
  admission_date: '', notes: '',
};

export default function MemberForm({ initial, onSaved, onCancel }) {
  const isEdit = !!initial?.id;

  const [form,    setForm]    = useState(isEdit
    ? {
        first_name:  initial.first_name || '',
        middle_name: initial.middle_name || '',
        last_name:   initial.last_name || '',
        gender:      initial.gender || '',
        date_of_birth: initial.date_of_birth ? String(initial.date_of_birth).slice(0, 10) : '',
        phone_primary: initial.phone_primary || '',
        email:       initial.email || '',
        address_line: initial.address_line || '',
        city:        initial.city || '',
        region:      initial.region || '',
        notes:       initial.notes || '',
      }
    : { ...EMPTY });
  const [churches, setChurches] = useState([]);
  const [errors,   setErrors]   = useState({});
  const [saving,   setSaving]   = useState(false);
  const [apiErr,   setApiErr]   = useState('');

  useEffect(() => {
    if (isEdit) return;
    getOrgDropdown()
      .then(r => setChurches(r.data.data.orgs || r.data.data || []))
      .catch(() => setChurches([]));
  }, [isEdit]);

  const set = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
    setErrors(p => ({ ...p, [name]: '' }));
  };

  const validate = () => {
    const errs = {};
    if (!form.first_name?.trim()) errs.first_name = 'First name is required.';
    if (!form.last_name?.trim())  errs.last_name  = 'Last name is required.';
    if (isEdit && form.gender && !['male', 'female'].includes(form.gender)) errs.gender = 'Invalid gender.';
    if (form.email && !/\S+@\S+\.\S+/.test(form.email)) errs.email = 'Enter a valid email.';
    if (!isEdit) {
      if (!form.org_id)           errs.org_id           = 'Church is required.';
      if (!form.membership_type)  errs.membership_type  = 'Membership type is required.';
      if (!['male', 'female'].includes(form.gender)) errs.gender = 'Gender is required.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true); setApiErr('');
    try {
      const payload = isEdit
        ? {
            first_name: form.first_name, middle_name: form.middle_name || undefined,
            last_name: form.last_name, gender: form.gender || undefined,
            date_of_birth: form.date_of_birth || undefined,
            phone_primary: form.phone_primary || undefined,
            email: form.email || undefined,
            address_line: form.address_line || undefined,
            city: form.city || undefined, region: form.region || undefined,
            notes: form.notes || undefined,
          }
        : {
            ...form,
            middle_name: form.middle_name || undefined,
            date_of_birth: form.date_of_birth || undefined,
            phone_primary: form.phone_primary || undefined,
            email: form.email || undefined,
            address_line: form.address_line || undefined,
            city: form.city || undefined, region: form.region || undefined,
            baptism_date: form.baptism_date || undefined,
            baptism_place: form.baptism_place || undefined,
            admission_date: form.admission_date || undefined,
            notes: form.notes || undefined,
          };
      const result = isEdit
        ? await membersApi.updateMember(initial.id, payload)
        : await membersApi.registerMember(payload);
      onSaved(result.data.data);
    } catch (err) {
      const e = err?.response?.data;
      const msg = e?.errors ? e.errors.map(x => `${x.field || x.path}: ${x.message}`).join('; ') : e?.message || 'Save failed.';
      setApiErr(msg);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {apiErr && <div className="mb-3"><AlertMessage type="error" message={apiErr} onDismiss={() => setApiErr('')} /></div>}

      <h5 className="form-section-title">Person Details</h5>
      <div className="row g-3">
        <div className="col-md-4">
          <FormField label="First Name" name="first_name" value={form.first_name}
            onChange={set} error={errors.first_name} required />
        </div>
        <div className="col-md-4">
          <FormField label="Middle Name" name="middle_name" value={form.middle_name} onChange={set} />
        </div>
        <div className="col-md-4">
          <FormField label="Last Name" name="last_name" value={form.last_name}
            onChange={set} error={errors.last_name} required />
        </div>
        <div className="col-md-4">
          <FormField label="Gender" name="gender" type="select" value={form.gender}
            onChange={set} error={errors.gender} required={!isEdit}
            options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]} />
        </div>
        <div className="col-md-4">
          <FormField label="Date of Birth" name="date_of_birth" type="date"
            value={form.date_of_birth} onChange={set} />
        </div>
        <div className="col-md-4">
          <FormField label="Phone" name="phone_primary" type="tel"
            value={form.phone_primary} onChange={set} />
        </div>
        <div className="col-md-6">
          <FormField label="Email" name="email" type="email" value={form.email} onChange={set} error={errors.email} />
        </div>
        <div className="col-md-6">
          <FormField label="City" name="city" value={form.city} onChange={set} />
        </div>
        <div className="col-md-6">
          <FormField label="Region" name="region" value={form.region} onChange={set} />
        </div>
        <div className="col-md-6">
          <FormField label="Address" name="address_line" value={form.address_line} onChange={set} />
        </div>
      </div>

      {!isEdit && (
        <>
          <h5 className="form-section-title">Membership</h5>
          <div className="row g-3">
            <div className="col-md-6">
              <FormField label="Church (Organization)" name="org_id" type="select"
                value={form.org_id} onChange={set} error={errors.org_id} required
                hint="Members register under a local church."
                options={churches.map(c => ({ value: c.id, label: c.name }))} />
            </div>
            <div className="col-md-6">
              <FormField label="Membership Type" name="membership_type" type="select"
                value={form.membership_type} onChange={set} error={errors.membership_type} required
                options={MEMBERSHIP_TYPES} />
            </div>
            <div className="col-md-6">
              <FormField label="Baptism Date" name="baptism_date" type="date"
                value={form.baptism_date} onChange={set} />
            </div>
            <div className="col-md-6">
              <FormField label="Baptism Place" name="baptism_place"
                value={form.baptism_place} onChange={set} placeholder="e.g. SDA Church, Addis Ababa" />
            </div>
            <div className="col-md-6">
              <FormField label="Admission Date" name="admission_date" type="date"
                value={form.admission_date} onChange={set} />
            </div>
          </div>
        </>
      )}

      <div className="mt-3">
        <FormField label="Notes" name="notes" type="textarea" value={form.notes} onChange={set} />
      </div>

      <div className="d-flex gap-2 justify-content-end mt-4">
        <button type="button" className="btn-outline-amms" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn-primary-amms" disabled={saving}>
          {saving ? 'Saving…' : isEdit ? 'Update Member' : 'Register Member'}
        </button>
      </div>

      <style>{`
        .form-section-title {
          font-size: .78rem; font-weight: 700; text-transform: uppercase;
          letter-spacing: .06em; color: var(--color-primary);
          margin: 1.25rem 0 .25rem; padding-bottom: .35rem;
          border-bottom: 1px solid var(--color-border);
        }
      `}</style>
    </form>
  );
}

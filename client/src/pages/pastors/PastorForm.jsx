/**
 * PastorForm — register / edit a pastor profile.
 * A pastor is a person + ministerial profile (ordination, education, etc.)
 */
import React, { useState } from 'react';
import FormField from '../../components/common/FormField.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import * as pastorsApi from '../../api/pastorsApi.js';

const ORDINATION = [
  { value: 'none',     label: 'Not ordained (Lay)' },
  { value: 'licensed', label: 'Licensed' },
  { value: 'ordained', label: 'Ordained' },
];
const EDUCATION = [
  { value: 'none',        label: 'None' },
  { value: 'certificate', label: 'Certificate' },
  { value: 'diploma',     label: 'Diploma' },
  { value: 'bachelors',   label: "Bachelor's" },
  { value: 'masters',     label: "Master's" },
  { value: 'doctorate',   label: 'Doctorate' },
];
const MARITAL = [
  { value: 'single',   label: 'Single' },
  { value: 'married',  label: 'Married' },
  { value: 'divorced', label: 'Divorced' },
  { value: 'widowed',  label: 'Widowed' },
];

const EMPTY = {
  first_name: '', middle_name: '', last_name: '', gender: 'male',
  date_of_birth: '', phone_primary: '', email: '', city: '', region: '',
  ordination_status: '', ordination_date: '', conference_name: '',
  education_level: '', seminary: '', languages: '', years_ministry: '',
  marital_status: '', spouse_name: '', notes: '',
};

export default function PastorForm({ initial, onSaved, onCancel }) {
  const isEdit = !!initial?.id;

  const [form, setForm] = useState(isEdit
    ? {
        first_name: initial.first_name || '', middle_name: initial.middle_name || '',
        last_name: initial.last_name || '', phone_primary: initial.phone_primary || '',
        email: initial.email || '', city: initial.city || '', region: initial.region || '',
        ordination_status: initial.ordination_status || '', ordination_date: initial.ordination_date?.slice(0, 10) || '',
        conference_name: initial.conference_name || '', education_level: initial.education_level || '',
        seminary: initial.seminary || '', languages: initial.languages || '',
        years_ministry: initial.years_ministry ?? '', marital_status: initial.marital_status || '',
        spouse_name: initial.spouse_name || '', notes: initial.notes || '',
        status: initial.status || 'active',
      }
    : { ...EMPTY });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [apiErr, setApiErr] = useState('');

  const set = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
    setErrors(p => ({ ...p, [name]: '' }));
  };

  const validate = () => {
    const errs = {};
    if (!form.first_name?.trim()) errs.first_name = 'First name is required.';
    if (!form.last_name?.trim())  errs.last_name  = 'Last name is required.';
    if (!isEdit && !form.ordination_status) errs.ordination_status = 'Ordination status is required.';
    if (form.email && !/\S+@\S+\.\S+/.test(form.email)) errs.email = 'Enter a valid email.';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true); setApiErr('');
    try {
      const payload = {
        ...form,
        middle_name: form.middle_name || undefined,
        date_of_birth: form.date_of_birth || undefined,
        phone_primary: form.phone_primary || undefined,
        email: form.email || undefined,
        city: form.city || undefined, region: form.region || undefined,
        ordination_date: form.ordination_date || undefined,
        conference_name: form.conference_name || undefined,
        education_level: form.education_level || undefined,
        seminary: form.seminary || undefined,
        languages: form.languages || undefined,
        years_ministry: form.years_ministry || undefined,
        marital_status: form.marital_status || undefined,
        spouse_name: form.spouse_name || undefined,
        notes: form.notes || undefined,
      };
      const result = isEdit
        ? await pastorsApi.updatePastor(initial.id, payload)
        : await pastorsApi.createPastor(payload);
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
          <FormField label="First Name" name="first_name" value={form.first_name} onChange={set} error={errors.first_name} required />
        </div>
        <div className="col-md-4">
          <FormField label="Middle Name" name="middle_name" value={form.middle_name} onChange={set} />
        </div>
        <div className="col-md-4">
          <FormField label="Last Name" name="last_name" value={form.last_name} onChange={set} error={errors.last_name} required />
        </div>
        <div className="col-md-4">
          <FormField label="Gender" name="gender" type="select" value={form.gender} onChange={set}
            disabled={isEdit}
            options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]} />
        </div>
        <div className="col-md-4">
          <FormField label="Date of Birth" name="date_of_birth" type="date" value={form.date_of_birth} onChange={set} disabled={isEdit} />
        </div>
        <div className="col-md-4">
          <FormField label="Phone" name="phone_primary" type="tel" value={form.phone_primary} onChange={set} />
        </div>
        <div className="col-md-6">
          <FormField label="Email" name="email" type="email" value={form.email} onChange={set} error={errors.email} />
        </div>
        <div className="col-md-3">
          <FormField label="City" name="city" value={form.city} onChange={set} />
        </div>
        <div className="col-md-3">
          <FormField label="Region" name="region" value={form.region} onChange={set} />
        </div>
      </div>

      <h5 className="form-section-title">Ministerial Profile</h5>
      <div className="row g-3">
        <div className="col-md-4">
          <FormField label="Ordination Status" name="ordination_status" type="select"
            value={form.ordination_status} onChange={set} error={errors.ordination_status} required={!isEdit}
            options={ORDINATION} />
        </div>
        <div className="col-md-4">
          <FormField label="Ordination Date" name="ordination_date" type="date"
            value={form.ordination_date} onChange={set} />
        </div>
        <div className="col-md-4">
          <FormField label="Ordaining Conference" name="conference_name" value={form.conference_name} onChange={set}
            placeholder="e.g. East Ethiopia Field" />
        </div>
        <div className="col-md-4">
          <FormField label="Education Level" name="education_level" type="select"
            value={form.education_level} onChange={set} options={EDUCATION} />
        </div>
        <div className="col-md-4">
          <FormField label="Seminary / Institution" name="seminary" value={form.seminary} onChange={set}
            placeholder="e.g. Ethiopian Adventist College" />
        </div>
        <div className="col-md-4">
          <FormField label="Languages" name="languages" value={form.languages} onChange={set}
            placeholder="e.g. Amharic, Afaan Oromo, English" />
        </div>
        <div className="col-md-4">
          <FormField label="Years of Ministry" name="years_ministry" type="number" min="0" max="80"
            value={form.years_ministry} onChange={set} />
        </div>
        <div className="col-md-4">
          <FormField label="Marital Status" name="marital_status" type="select"
            value={form.marital_status} onChange={set} options={MARITAL} />
        </div>
        <div className="col-md-4">
          <FormField label="Spouse Name" name="spouse_name" value={form.spouse_name} onChange={set} />
        </div>
        {isEdit && (
          <div className="col-md-4">
            <FormField label="Pastor Status" name="status" type="select" value={form.status} onChange={set}
              options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }, { value: 'retired', label: 'Retired' }]} />
          </div>
        )}
      </div>

      <div className="mt-3">
        <FormField label="Notes" name="notes" type="textarea" value={form.notes} onChange={set} />
      </div>

      <div className="d-flex gap-2 justify-content-end mt-4">
        <button type="button" className="btn-outline-amms" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn-primary-amms" disabled={saving}>
          {saving ? 'Saving…' : isEdit ? 'Update Pastor' : 'Register Pastor'}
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

/**
 * ApplicationForm — submit a pastor recruitment application.
 */
import React, { useEffect, useState } from 'react';
import FormField from '../../components/common/FormField.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import * as pastorsApi from '../../api/pastorsApi.js';
import { getOrgDropdown } from '../../api/organizationsApi.js';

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

const EMPTY = {
  first_name: '', middle_name: '', last_name: '', gender: 'male',
  phone_primary: '', email: '', city: '', region: '',
  org_id: '', position_sought: '', ordination_status: '',
  education_level: '', experience_years: '', motivation: '',
};

export default function ApplicationForm({ onSaved, onCancel }) {
  const [form, setForm]     = useState({ ...EMPTY });
  const [orgs,  setOrgs]    = useState([]);
  const [errors, setErrors] = useState({});
  const [error, setError]   = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getOrgDropdown()
      .then(r => setOrgs(r.data.data || []))
      .catch(() => setOrgs([]));
  }, []);

  const set = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
    setErrors(p => ({ ...p, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.first_name?.trim()) errs.first_name = 'First name is required.';
    if (!form.last_name?.trim())  errs.last_name  = 'Last name is required.';
    if (!form.org_id)             errs.org_id     = 'Organization is required.';
    if (!form.position_sought?.trim()) errs.position_sought = 'Position sought is required.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true); setError('');
    try {
      const r = await pastorsApi.createApplication({
        ...form,
        middle_name: form.middle_name || undefined,
        phone_primary: form.phone_primary || undefined,
        email: form.email || undefined,
        city: form.city || undefined, region: form.region || undefined,
        ordination_status: form.ordination_status || undefined,
        education_level: form.education_level || undefined,
        experience_years: form.experience_years || undefined,
        motivation: form.motivation || undefined,
      });
      onSaved(r.data.data);
    } catch (err) {
      const e = err?.response?.data;
      setError(e?.errors ? e.errors.map(x => `${x.field || x.path}: ${x.message}`).join('; ') : e?.message || 'Submission failed.');
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {error && <div className="mb-3"><AlertMessage type="error" message={error} onDismiss={() => setError('')} /></div>}

      <h5 className="form-section-title">Applicant</h5>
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
            options={[{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }]} />
        </div>
        <div className="col-md-4">
          <FormField label="Phone" name="phone_primary" type="tel" value={form.phone_primary} onChange={set} />
        </div>
        <div className="col-md-4">
          <FormField label="Email" name="email" type="email" value={form.email} onChange={set} />
        </div>
        <div className="col-md-6">
          <FormField label="City" name="city" value={form.city} onChange={set} />
        </div>
        <div className="col-md-6">
          <FormField label="Region" name="region" value={form.region} onChange={set} />
        </div>
      </div>

      <h5 className="form-section-title">Application</h5>
      <div className="row g-3">
        <div className="col-md-6">
          <FormField label="Recruiting Organization" name="org_id" type="select"
            value={form.org_id} onChange={set} error={errors.org_id} required
            options={orgs.map(o => ({ value: o.id, label: o.name }))} />
        </div>
        <div className="col-md-6">
          <FormField label="Position Sought" name="position_sought" value={form.position_sought}
            onChange={set} error={errors.position_sought} required
            placeholder="e.g. District Pastor" />
        </div>
        <div className="col-md-4">
          <FormField label="Ordination Status" name="ordination_status" type="select"
            value={form.ordination_status} onChange={set} options={ORDINATION} />
        </div>
        <div className="col-md-4">
          <FormField label="Education Level" name="education_level" type="select"
            value={form.education_level} onChange={set} options={EDUCATION} />
        </div>
        <div className="col-md-4">
          <FormField label="Experience (years)" name="experience_years" type="number" min="0" max="80"
            value={form.experience_years} onChange={set} />
        </div>
        <div className="col-12">
          <FormField label="Motivation" name="motivation" type="textarea" value={form.motivation} onChange={set}
            placeholder="Sense of calling, ministry experience, references…" />
        </div>
      </div>

      <div className="d-flex gap-2 justify-content-end mt-4">
        <button type="button" className="btn-outline-amms" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn-primary-amms" disabled={saving}>
          {saving ? 'Submitting…' : 'Submit Application'}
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

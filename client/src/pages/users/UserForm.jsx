/**
 * UserForm — create / edit user modal form.
 */
import React, { useState, useEffect } from 'react';
import FormField from '../../components/common/FormField.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import * as usersApi from '../../api/usersApi.js';

const EMPTY_CREATE = { email: '', full_name: '', phone: '', password: '' };
const EMPTY_EDIT   = { full_name: '', phone: '' };

export default function UserForm({ initial, onSaved, onCancel }) {
  const isEdit = !!initial?.id;
  const [form,   setForm]   = useState(isEdit ? { full_name: initial.full_name, phone: initial.phone || '' } : { ...EMPTY_CREATE });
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
    if (!form.full_name?.trim()) errs.full_name = 'Full name is required.';
    if (!isEdit) {
      if (!form.email?.trim())    errs.email    = 'Email is required.';
      else if (!/\S+@\S+\.\S+/.test(form.email)) errs.email = 'Enter a valid email.';
      if (!form.password)         errs.password = 'Password is required.';
      else if (form.password.length < 8) errs.password = 'Min 8 characters.';
      else if (!/[A-Z]/.test(form.password)) errs.password = 'Must include an uppercase letter.';
      else if (!/[0-9]/.test(form.password)) errs.password = 'Must include a number.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true); setApiErr('');
    try {
      let result;
      if (isEdit) {
        result = await usersApi.updateUser(initial.id, { full_name: form.full_name, phone: form.phone });
      } else {
        result = await usersApi.createUser(form);
      }
      onSaved(result.data.data);
    } catch (err) {
      const e = err?.response?.data;
      const msg = e?.errors ? e.errors.map(x => `${x.field}: ${x.message}`).join('; ') : e?.message || 'Save failed.';
      setApiErr(msg);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {apiErr && <div className="mb-3"><AlertMessage type="error" message={apiErr} onDismiss={() => setApiErr('')} /></div>}

      <div className="row g-3">
        <div className="col-12">
          <FormField label="Full Name" name="full_name" value={form.full_name}
            onChange={set} error={errors.full_name} required placeholder="e.g. Alemayehu Tadesse" />
        </div>
        {!isEdit && (
          <div className="col-md-6">
            <FormField label="Email Address" name="email" type="email"
              value={form.email} onChange={set} error={errors.email} required />
          </div>
        )}
        <div className={!isEdit ? 'col-md-6' : 'col-md-6'}>
          <FormField label="Phone" name="phone" type="tel"
            value={form.phone} onChange={set} error={errors.phone} />
        </div>
        {!isEdit && (
          <div className="col-12">
            <FormField label="Initial Password" name="password" type="password"
              value={form.password} onChange={set} error={errors.password} required
              hint="Min 8 chars, uppercase letter, number. User must change on first login." />
          </div>
        )}
        {isEdit && (
          <div className="col-12">
            <div className="alert-amms info">
              Email address cannot be changed here. To update email, contact a system administrator.
            </div>
          </div>
        )}
      </div>

      <div className="d-flex gap-2 justify-content-end mt-4">
        <button type="button" className="btn-outline-amms" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn-primary-amms" disabled={saving}>
          {saving ? 'Saving…' : isEdit ? 'Update User' : 'Create User'}
        </button>
      </div>
    </form>
  );
}

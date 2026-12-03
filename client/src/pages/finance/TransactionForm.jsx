/**
 * TransactionForm — record an income or expense transaction.
 * Every entry starts as pending and must be approved by another user.
 */
import React, { useEffect, useState } from 'react';
import FormField from '../../components/common/FormField.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import * as financeApi from '../../api/financeApi.js';
import { getOrgDropdown } from '../../api/organizationsApi.js';

export default function TransactionForm({ onSaved, onCancel }) {
  const [form, setForm] = useState({
    org_id: '', type: 'income', category_id: '', amount: '',
    transaction_date: new Date().toISOString().slice(0, 10),
    method: 'cash', reference_no: '', description: '',
  });
  const [orgs, setOrgs]     = useState([]);
  const [cats, setCats]     = useState([]);
  const [errors, setErrors] = useState({});
  const [apiErr, setApiErr] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getOrgDropdown().then(r => setOrgs(r.data.data || [])).catch(() => {});
    financeApi.getCategories().then(r => setCats(r.data.data || [])).catch(() => {});
  }, []);

  const visibleCats = cats.filter(c => c.type === form.type);

  const set = (e) => {
    const { name, value } = e.target;
    setForm(f => ({
      ...f,
      [name]: value,
      ...(name === 'type' ? { category_id: '' } : {}),
    }));
    setErrors(p => ({ ...p, [name]: '' }));
  };

  const validate = () => {
    const errs = {};
    if (!form.org_id)  errs.org_id  = 'Organization is required.';
    if (!form.amount || Number(form.amount) <= 0) errs.amount = 'Enter a positive amount.';
    if (!form.transaction_date) errs.transaction_date = 'Date is required.';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true); setApiErr('');
    try {
      const r = await financeApi.createTransaction({
        org_id: form.org_id,
        type: form.type,
        category_id: form.category_id || undefined,
        amount: Number(form.amount),
        transaction_date: form.transaction_date,
        method: form.method,
        reference_no: form.reference_no || undefined,
        description: form.description || undefined,
      });
      onSaved(r.data.data);
    } catch (err) {
      const e = err?.response?.data;
      const msg = e?.errors ? e.errors.map(x => `${x.field || x.path}: ${x.message}`).join('; ') : e?.message || 'Save failed.';
      setApiErr(msg);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {apiErr && <div className="mb-3"><AlertMessage type="error" message={apiErr} onDismiss={() => setApiErr('')} /></div>}

      <div className="row g-3">
        <div className="col-md-6">
          <FormField label="Organization" name="org_id" type="select"
            value={form.org_id} onChange={set} error={errors.org_id} required
            options={orgs.map(o => ({ value: o.id, label: o.name }))} />
        </div>
        <div className="col-md-6">
          <FormField label="Type" name="type" type="select" value={form.type} onChange={set}
            options={[{ value: 'income', label: 'Income (Tithe / Offering…)' }, { value: 'expense', label: 'Expense' }]} />
        </div>
        <div className="col-md-6">
          <FormField label="Category" name="category_id" type="select"
            value={form.category_id} onChange={set}
            options={visibleCats.map(c => ({ value: c.id, label: c.name }))} />
        </div>
        <div className="col-md-3">
          <FormField label="Amount (ETB)" name="amount" type="number" step="0.01" min="0.01"
            value={form.amount} onChange={set} error={errors.amount} required />
        </div>
        <div className="col-md-3">
          <FormField label="Date" name="transaction_date" type="date"
            value={form.transaction_date} onChange={set} error={errors.transaction_date} required />
        </div>
        <div className="col-md-3">
          <FormField label="Method" name="method" type="select" value={form.method} onChange={set}
            options={financeApi.PAYMENT_METHODS} />
        </div>
        <div className="col-md-9">
          <FormField label="Reference / Receipt No." name="reference_no"
            value={form.reference_no} onChange={set} placeholder="Optional" />
        </div>
        <div className="col-12">
          <FormField label="Description" name="description" type="textarea"
            value={form.description} onChange={set} placeholder="e.g. Sabbath tithe collection, week of 2026-11-28" />
        </div>
      </div>

      <div className="alert-amms info" style={{ fontSize: '.78rem', marginTop: '.5rem' }}>
        The transaction will be recorded as <strong>pending</strong> and must be approved
        by another authorized user before it counts in the totals.
      </div>

      <div className="d-flex gap-2 justify-content-end mt-3">
        <button type="button" className="btn-outline-amms" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="submit" className="btn-primary-amms" disabled={saving}>
          {saving ? 'Saving…' : 'Record Transaction'}
        </button>
      </div>
    </form>
  );
}

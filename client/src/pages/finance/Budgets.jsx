/**
 * Budgets.jsx — annual planned amounts per organization & category,
 * with actuals tracked against each budget line.
 */
import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineArrowLeft, HiOutlinePlus } from 'react-icons/hi2';
import PageHeader from '../../components/common/PageHeader.jsx';
import Modal from '../../components/common/Modal.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import FormField from '../../components/common/FormField.jsx';
import * as financeApi from '../../api/financeApi.js';
import { getOrgDropdown } from '../../api/organizationsApi.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function Budgets() {
  const { hasPermission } = useAuth();
  const canBudget = hasPermission('finance:budget');

  const year = new Date().getFullYear();

  const [data, setData]         = useState({ year, budgets: [] });
  const [orgs, setOrgs]        = useState([]);
  const [cats, setCats]        = useState([]);
  const [orgFilter, setOrgFilter] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    org_id: '', category_id: '', budget_year: year, planned_amount: '', notes: '',
  });
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    financeApi.getBudgets({ year, org_id: orgFilter || undefined })
      .then(r => setData(r.data.data))
      .catch(() => setError('Failed to load budgets.'));
  }, [orgFilter]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    getOrgDropdown().then(r => setOrgs(r.data.data || [])).catch(() => {});
    financeApi.getCategories().then(r => setCats(r.data.data || [])).catch(() => {});
  }, []);

  const set = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.org_id)      { setFormErr('Organization is required.'); return; }
    if (!form.category_id) { setFormErr('Category is required.'); return; }
    setSaving(true); setFormErr('');
    try {
      await financeApi.upsertBudget({
        org_id: form.org_id, category_id: form.category_id,
        budget_year: Number(form.budget_year), planned_amount: Number(form.planned_amount || 0),
        notes: form.notes || undefined,
      });
      setToast('Budget saved.');
      setShowForm(false);
      load();
    } catch (err) {
      setFormErr(err?.response?.data?.message || 'Save failed.');
    } finally { setSaving(false); }
  };

  const money = (v) => Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const totals = data.budgets.reduce((acc, b) => ({
    income: acc.income + (b.category_type === 'income' ? Number(b.planned_amount) : 0),
    incomeActual: acc.incomeActual + (b.category_type === 'income' ? Number(b.actual_amount) : 0),
    expense: acc.expense + (b.category_type === 'expense' ? Number(b.planned_amount) : 0),
    expenseActual: acc.expenseActual + (b.category_type === 'expense' ? Number(b.actual_amount) : 0),
  }), { income: 0, incomeActual: 0, expense: 0, expenseActual: 0 });

  return (
    <div>
      <PageHeader title="Budgets" subtitle={`Annual plan vs. actuals for ${data.year}.`}>
        <Link to="/finance" className="btn-outline-amms" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <HiOutlineArrowLeft size={16} /> Finance
        </Link>
        {canBudget && (
          <button className="btn-primary-amms" onClick={() => setShowForm(true)}>
            <HiOutlinePlus size={16} /> Set Budget
          </button>
        )}
      </PageHeader>

      {error && <div className="mb-3"><AlertMessage type="error" message={error} onDismiss={() => setError('')} /></div>}
      {toast && <div className="mb-3"><AlertMessage type="success" message={toast} onDismiss={() => setToast('')} /></div>}

      {data.budgets.length > 0 && (
        <div className="finance-stats-grid" style={{ marginBottom: '1.25rem' }}>
          <div className="fin-stat-card fin-in">
            <div className="fin-stat-value">ETB {money(totals.income)}</div>
            <div className="fin-stat-label">Planned Income {data.year}</div>
          </div>
          <div className="fin-stat-card fin-in">
            <div className="fin-stat-value">ETB {money(totals.incomeActual)}</div>
            <div className="fin-stat-label">Actual Income (approved)</div>
          </div>
          <div className="fin-stat-card fin-out">
            <div className="fin-stat-value">ETB {money(totals.expense)}</div>
            <div className="fin-stat-label">Planned Expense {data.year}</div>
          </div>
          <div className="fin-stat-card fin-out">
            <div className="fin-stat-value">ETB {money(totals.expenseActual)}</div>
            <div className="fin-stat-label">Actual Expense (approved)</div>
          </div>
        </div>
      )}

      <div className="amms-card" style={{ padding: '1.25rem' }}>
        <div className="d-flex gap-2 mb-3">
          <select className="form-select form-select-sm" style={{ width: 'auto' }} value={orgFilter}
            onChange={e => setOrgFilter(e.target.value)} aria-label="Organization filter">
            <option value="">All organizations</option>
            {orgs.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>

        {data.budgets.length === 0 ? (
          <p style={{ fontSize: '.9rem', color: 'var(--color-muted)', padding: '1rem 0' }}>
            No budgets set yet for {data.year}. Use "Set Budget" to plan income and expenses per category.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table-amms">
              <thead>
                <tr>
                  <th>Organization</th>
                  <th>Category</th>
                  <th style={{ textAlign: 'right' }}>Planned</th>
                  <th style={{ textAlign: 'right' }}>Actual</th>
                  <th style={{ width: '35%' }}>Progress</th>
                </tr>
              </thead>
              <tbody>
                {data.budgets.map(b => {
                  const pct = Number(b.planned_amount) > 0
                    ? Math.min(100, (Number(b.actual_amount) / Number(b.planned_amount)) * 100) : 0;
                  return (
                    <tr key={b.id}>
                      <td>{b.org_name}</td>
                      <td>
                        <span style={{ color: b.category_type === 'income' ? '#2e7d32' : '#c62828', fontWeight: 700 }}>
                          {b.category_type === 'income' ? '↑' : '↓'}
                        </span>{' '}{b.category_name}
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{money(b.planned_amount)}</td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{money(b.actual_amount)}</td>
                      <td>
                        <div style={{ background: 'var(--color-bg)', borderRadius: 'var(--radius-full)', height: 10, overflow: 'hidden' }}>
                          <div style={{
                            width: `${pct}%`, height: '100%',
                            background: pct >= 100 ? '#c62828' : b.category_type === 'income' ? '#66bb6a' : '#ef5350',
                          }} />
                        </div>
                        <span style={{ fontSize: '.7rem', color: 'var(--color-muted)' }}>{pct.toFixed(0)}%</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Set budget */}
      <Modal open={showForm} title="Set Budget" onClose={() => setShowForm(false)} size="sm">
        <form onSubmit={handleSave} noValidate>
          {formErr && <div className="mb-3"><AlertMessage type="error" message={formErr} onDismiss={() => setFormErr('')} /></div>}

          <FormField label="Organization" name="org_id" type="select" value={form.org_id} onChange={set} required
            options={orgs.map(o => ({ value: o.id, label: o.name }))} />

          <FormField label="Category" name="category_id" type="select" value={form.category_id} onChange={set} required
            options={cats.map(c => ({ value: c.id, label: `${c.type === 'income' ? '↑' : '↓'} ${c.name}` }))} />

          <div className="row g-3">
            <div className="col-6">
              <FormField label="Budget Year" name="budget_year" type="number" min="2000" max="2200"
                value={form.budget_year} onChange={set} required />
            </div>
            <div className="col-6">
              <FormField label="Planned Amount (ETB)" name="planned_amount" type="number" step="0.01" min="0"
                value={form.planned_amount} onChange={set} required />
            </div>
          </div>

          <FormField label="Notes" name="notes" type="textarea" value={form.notes} onChange={set} />

          <div className="d-flex gap-2 justify-content-end mt-3">
            <button type="button" className="btn-outline-amms" onClick={() => setShowForm(false)} disabled={saving}>Cancel</button>
            <button type="submit" className="btn-primary-amms" disabled={saving}>
              {saving ? 'Saving…' : 'Save Budget'}
            </button>
          </div>
        </form>
      </Modal>

      <style>{`
        .finance-stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: .75rem; }
        .fin-stat-card { background: #fff; border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: .9rem 1rem; border-left: 4px solid var(--color-primary); }
        .fin-stat-card.fin-in  { border-left-color: #2e7d32; }
        .fin-stat-card.fin-out { border-left-color: #c62828; }
        .fin-stat-value { font-size: 1.25rem; font-weight: 800; line-height: 1.15; }
        .fin-stat-label { font-size: .72rem; font-weight: 600; color: var(--color-muted); text-transform: uppercase; letter-spacing: .04em; margin-top: .2rem; }
      `}</style>
    </div>
  );
}

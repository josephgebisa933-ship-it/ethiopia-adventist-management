/**
 * Finance.jsx — income & expense management.
 * Stats summary (yearly/monthly), transaction register with filters,
 * record / edit (pending only) / approve / reject flows.
 */
import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { HiOutlinePlus } from 'react-icons/hi2';
import PageHeader from '../../components/common/PageHeader.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import Modal from '../../components/common/Modal.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import FormField from '../../components/common/FormField.jsx';
import TransactionForm from './TransactionForm.jsx';
import * as financeApi from '../../api/financeApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate } from '../../utils/formatters.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function Finance() {
  const { hasPermission, user } = useAuth();
  const canCreate  = hasPermission('finance:create');
  const canReview  = hasPermission('finance:approve');

  const year = new Date().getFullYear();

  const [txs, setTxs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('all');
  const [from, setFrom] = useState(`${year}-01-01`);
  const [to, setTo] = useState(`${year}-12-31`);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [stats, setStats] = useState(null);

  const [showCreate, setShowCreate] = useState(false);
  const [editTx, setEditTx] = useState(null);
  const [reviewTx, setReviewTx] = useState(null);
  const [reviewForm, setReviewForm] = useState({ action: 'approved', rejection_reason: '' });
  const [saving, setSaving] = useState(false);
  const [reviewErr, setReviewErr] = useState('');

  const LIMIT = 25;

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await financeApi.getTransactions({
        page, limit: LIMIT, search: search || undefined,
        type: type || undefined, status,
        from: from || undefined, to: to || undefined,
      });
      setTxs(r.data.data.transactions);
      setTotal(r.data.data.pagination.total);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load transactions.');
    } finally { setLoading(false); }
  }, [page, search, type, status, from, to]);

  useEffect(() => { load(); }, [load]);

  const refreshStats = () =>
    financeApi.getFinanceStats({ year })
      .then(r => setStats(r.data.data))
      .catch(() => {});
  useEffect(() => { refreshStats(); }, []);

  const openReview = (t) => {
    setReviewTx(t);
    setReviewForm({ action: 'approved', rejection_reason: '' });
    setReviewErr('');
  };

  const handleReview = async (e) => {
    e.preventDefault();
    if (reviewForm.action === 'rejected' && !reviewForm.rejection_reason?.trim()) {
      setReviewErr('A rejection reason is required.'); return;
    }
    setSaving(true); setReviewErr('');
    try {
      await financeApi.reviewTransaction(reviewTx.id, {
        action: reviewForm.action,
        rejection_reason: reviewForm.rejection_reason || undefined,
      });
      setToast(`Transaction ${reviewForm.action}.`);
      setReviewTx(null);
      load(); refreshStats();
    } catch (err) {
      setReviewErr(err?.response?.data?.message || 'Review failed.');
    } finally { setSaving(false); }
  };

  const money = (v) => Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const isMine = (t) => t.recorded_by === user?.id;

  const columns = [
    { key: 'transaction_date', label: 'Date', render: r => formatDate(r.transaction_date), style: { whiteSpace: 'nowrap' } },
    {
      key: 'type', label: 'Type', style: { width: 86 },
      render: r => (
        <span style={{
          fontSize: '.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: 'var(--radius-full)',
          background: r.type === 'income' ? '#e8f5e9' : '#fbe9e7', color: r.type === 'income' ? '#2e7d32' : '#c62828',
        }}>{r.type === 'income' ? 'IN' : 'OUT'}</span>
      ),
    },
    {
      key: 'amount', label: 'Amount (ETB)', style: { textAlign: 'right', whiteSpace: 'nowrap' },
      render: r => <strong style={{ color: r.type === 'income' ? '#2e7d32' : '#c62828' }}>{money(r.amount)}</strong>,
    },
    { key: 'category_name', label: 'Category', render: r => r.category_name || '—' },
    { key: 'org_name', label: 'Organization' },
    { key: 'reference_no', label: 'Ref.', render: r => r.reference_no || '—' },
    { key: 'recorded_by_name', label: 'Recorded By', render: r => r.recorded_by_name || '—' },
    { key: 'status', label: 'Status', render: r => <StatusBadge status={r.status} />, style: { width: 96 } },
    {
      key: 'actions', label: '', style: { width: 120, textAlign: 'right' },
      render: r => (
        <div style={{ display: 'flex', gap: '.35rem', justifyContent: 'flex-end' }}>
          {r.status === 'pending' && isMine(r) && (
            <button className="btn-outline-amms" style={{ padding: '2px 8px', fontSize: '.75rem' }}
              onClick={() => setEditTx(r)}>Edit</button>
          )}
          {r.status === 'pending' && canReview && !isMine(r) && (
            <button className="btn-primary-amms" style={{ padding: '2px 8px', fontSize: '.75rem' }}
              onClick={() => openReview(r)}>Review</button>
          )}
        </div>
      ),
    },
  ];

  const statCards = stats ? [
    { label: `Income ${year}`,  value: `ETB ${money(stats.income)}`,  cls: 'fin-in' },
    { label: `Expense ${year}`, value: `ETB ${money(stats.expense)}`, cls: 'fin-out' },
    { label: `Net ${year}`,     value: `ETB ${money(stats.net)}`,     cls: stats.net >= 0 ? 'fin-in' : 'fin-out' },
    { label: 'Pending Review', value: stats.pending,                cls: 'fin-pending' },
    { label: 'Approved Entries', value: stats.approved,               cls: 'fin-ok' },
  ] : [];

  const maxMonthly = Math.max(1, ...(stats?.monthly || []).map(m => Math.max(m.income, m.expense)));

  return (
    <div>
      <PageHeader title="Finance" subtitle="Tithes, offerings, and expenses. Every entry requires approval by another authorized user.">
        <Link to="/finance/budgets" className="btn-outline-amms" style={{ textDecoration: 'none' }}>
          Budgets
        </Link>
        {canCreate && (
          <button className="btn-primary-amms" onClick={() => setShowCreate(true)}>
            <HiOutlinePlus size={16} /> Record Transaction
          </button>
        )}
      </PageHeader>

      {error && <div className="mb-3"><AlertMessage type="error" message={error} onDismiss={() => setError('')} /></div>}
      {toast && <div className="mb-3"><AlertMessage type="success" message={toast} onDismiss={() => setToast('')} /></div>}

      {/* Stats */}
      {stats && (
        <>
          <div className="finance-stats-grid">
            {statCards.map(s => (
              <div key={s.label} className={`fin-stat-card ${s.cls}`}>
                <div className="fin-stat-value">{s.value}</div>
                <div className="fin-stat-label">{s.label}</div>
              </div>
            ))}
          </div>

          <div className="amms-card" style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
            <h3 className="card-title">Monthly Flow ({year}, approved only)</h3>
            <div className="fin-monthly">
              {MONTHS.map((m, i) => {
                const row = stats.monthly.find(x => x.month === i + 1);
                return (
                  <div key={m} className="fin-month-col">
                    <div className="fin-bars">
                      <div className="fin-bar in" style={{ height: `${((row?.income || 0) / maxMonthly) * 100}%` }}
                        title={`Income: ETB ${money(row?.income || 0)}`} />
                      <div className="fin-bar out" style={{ height: `${((row?.expense || 0) / maxMonthly) * 100}%` }}
                        title={`Expense: ETB ${money(row?.expense || 0)}`} />
                    </div>
                    <div className="fin-month-label">{m}</div>
                  </div>
                );
              })}
            </div>
            <div className="fin-legend">
              <span><i className="fin-dot in" /> Income</span>
              <span><i className="fin-dot out" /> Expense</span>
            </div>

            {stats.by_category?.length > 0 && (
              <>
                <h4 style={{ fontSize: '.85rem', fontWeight: 700, marginTop: '1.25rem', marginBottom: '.5rem' }}>
                  Top Categories
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '.5rem' }}>
                  {stats.by_category.map(c => (
                    <div key={c.name} style={{ display: 'flex', justifyContent: 'space-between', gap: '.75rem', padding: '.45rem .7rem', background: 'var(--color-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                      <span style={{ fontSize: '.8rem' }}>
                        <span style={{ color: c.type === 'income' ? '#2e7d32' : '#c62828', fontWeight: 700 }}>
                          {c.type === 'income' ? '↑' : '↓'}
                        </span>{' '}{c.name}
                      </span>
                      <strong style={{ fontSize: '.8rem' }}>{money(c.total)}</strong>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* Register */}
      <div className="amms-card" style={{ padding: '1.25rem' }}>
        <div className="d-flex gap-2 flex-wrap align-items-end mb-3">
          <select className="form-select form-select-sm" style={{ width: 'auto' }} value={type}
            onChange={e => { setType(e.target.value); setPage(1); }} aria-label="Type filter">
            <option value="">All types</option>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>
          <select className="form-select form-select-sm" style={{ width: 'auto' }} value={status}
            onChange={e => { setStatus(e.target.value); setPage(1); }} aria-label="Status filter">
            {financeApi.TX_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <div>
            <label style={{ fontSize: '.72rem', color: 'var(--color-muted)', display: 'block' }}>From</label>
            <input type="date" className="form-control form-control-sm" value={from} style={{ width: 'auto' }}
              onChange={e => { setFrom(e.target.value); setPage(1); }} />
          </div>
          <div>
            <label style={{ fontSize: '.72rem', color: 'var(--color-muted)', display: 'block' }}>To</label>
            <input type="date" className="form-control form-control-sm" value={to} style={{ width: 'auto' }}
              onChange={e => { setTo(e.target.value); setPage(1); }} />
          </div>
        </div>

        <DataTable
          columns={columns} data={txs} total={total}
          page={page} limit={LIMIT} loading={loading}
          onPageChange={setPage}
          onSearch={s => { setSearch(s); setPage(1); }}
          searchPlaceholder="Search reference or description…"
          emptyMessage="No transactions for these filters."
        />
      </div>

      {/* Record */}
      <Modal open={showCreate} title="Record Transaction" onClose={() => setShowCreate(false)} size="md">
        <TransactionForm
          onSaved={() => { setShowCreate(false); setToast('Transaction recorded — pending approval.'); load(); refreshStats(); }}
          onCancel={() => setShowCreate(false)} />
      </Modal>

      {/* Edit pending */}
      <Modal open={!!editTx} title="Edit Pending Transaction" onClose={() => setEditTx(null)} size="sm">
        {editTx && (
          <form onSubmit={async (e) => {
            e.preventDefault();
            setSaving(true);
            try {
              await financeApi.updateTransaction(editTx.id, {
                category_id: editTx.category_id || undefined,
                amount: Number(editTx.amount),
                transaction_date: editTx.transaction_date?.slice?.(0, 10),
                method: editTx.method,
                reference_no: editTx.reference_no || undefined,
                description: editTx.description || undefined,
              });
              setToast('Transaction updated.');
              setEditTx(null); load();
            } catch (err) {
              setReviewErr(err?.response?.data?.message || 'Update failed.');
            } finally { setSaving(false); }
          }} noValidate>
            {reviewErr && <div className="mb-3"><AlertMessage type="error" message={reviewErr} onDismiss={() => setReviewErr('')} /></div>}

            <div className="alert-amms info" style={{ marginBottom: '1rem', fontSize: '.82rem' }}>
              Editing <strong>{editTx.type} · ETB {money(editTx.amount)}</strong> at {editTx.org_name}.
              Only pending transactions can be edited.
            </div>

            <FormField label="Amount (ETB)" name="amount" type="number" step="0.01" min="0.01"
              value={editTx.amount}
              onChange={e => setEditTx(t => ({ ...t, amount: e.target.value }))} required />
            <FormField label="Reference / Receipt No." name="reference_no"
              value={editTx.reference_no || ''}
              onChange={e => setEditTx(t => ({ ...t, reference_no: e.target.value }))} />
            <FormField label="Description" name="description" type="textarea"
              value={editTx.description || ''}
              onChange={e => setEditTx(t => ({ ...t, description: e.target.value }))} />

            <div className="d-flex gap-2 justify-content-end mt-3">
              <button type="button" className="btn-outline-amms" onClick={() => setEditTx(null)} disabled={saving}>Cancel</button>
              <button type="submit" className="btn-primary-amms" disabled={saving}>
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Review */}
      <Modal open={!!reviewTx} title="Review Transaction" onClose={() => setReviewTx(null)} size="sm">
        {reviewTx && (
          <form onSubmit={handleReview} noValidate>
            {reviewErr && <div className="mb-3"><AlertMessage type="error" message={reviewErr} onDismiss={() => setReviewErr('')} /></div>}

            <div className="alert-amms info" style={{ marginBottom: '1rem', fontSize: '.82rem' }}>
              <strong>{reviewTx.type === 'income' ? 'Income' : 'Expense'} · ETB {money(reviewTx.amount)}</strong><br />
              {reviewTx.org_name}{reviewTx.category_name ? ` · ${reviewTx.category_name}` : ''}<br />
              {formatDate(reviewTx.transaction_date)} · by {reviewTx.recorded_by_name}
              {reviewTx.reference_no ? ` · Ref ${reviewTx.reference_no}` : ''}
            </div>

            {reviewTx.description && (
              <p style={{ fontSize: '.82rem', background: 'var(--color-bg)', padding: '.6rem .8rem', borderRadius: 'var(--radius-md)' }}>
                {reviewTx.description}
              </p>
            )}

            <FormField label="Decision" name="action" type="select" value={reviewForm.action}
              onChange={e => setReviewForm(f => ({ ...f, action: e.target.value }))}
              options={[{ value: 'approved', label: 'Approve' }, { value: 'rejected', label: 'Reject' }]} />

            {reviewForm.action === 'rejected' && (
              <FormField label="Rejection Reason" name="rejection_reason" type="textarea"
                value={reviewForm.rejection_reason}
                onChange={e => setReviewForm(f => ({ ...f, rejection_reason: e.target.value }))} required />
            )}

            <div className="d-flex gap-2 justify-content-end mt-3">
              <button type="button" className="btn-outline-amms" onClick={() => setReviewTx(null)} disabled={saving}>Cancel</button>
              <button type="submit" className="btn-primary-amms" disabled={saving}
                style={reviewForm.action === 'rejected' ? { background: 'var(--color-danger, #c62828)' } : undefined}>
                {saving ? 'Processing…' : reviewForm.action === 'approved' ? 'Approve' : 'Reject'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <style>{`
        .finance-stats-grid {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
          gap: .75rem; margin-bottom: 1.25rem;
        }
        .fin-stat-card {
          background: #fff; border: 1px solid var(--color-border);
          border-radius: var(--radius-md); padding: .9rem 1rem; border-left: 4px solid var(--color-primary);
        }
        .fin-stat-card.fin-in      { border-left-color: #2e7d32; }
        .fin-stat-card.fin-out     { border-left-color: #c62828; }
        .fin-stat-card.fin-pending { border-left-color: #f9a825; }
        .fin-stat-card.fin-ok      { border-left-color: #0288d1; }
        .fin-stat-value { font-size: 1.25rem; font-weight: 800; line-height: 1.15; }
        .fin-stat-label { font-size: .72rem; font-weight: 600; color: var(--color-muted); text-transform: uppercase; letter-spacing: .04em; margin-top: .2rem; }
        .fin-monthly { display: flex; gap: .4rem; align-items: flex-end; }
        .fin-month-col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: .25rem; }
        .fin-bars { display: flex; gap: 3px; align-items: flex-end; height: 110px; }
        .fin-bar { width: 14px; border-radius: 4px 4px 0 0; min-height: 2px; transition: height .3s ease; }
        .fin-bar.in  { background: #66bb6a; }
        .fin-bar.out { background: #ef5350; }
        .fin-month-label { font-size: .68rem; color: var(--color-muted); font-weight: 600; }
        .fin-legend { display: flex; gap: 1.25rem; margin-top: .75rem; font-size: .78rem; color: var(--color-muted); }
        .fin-dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 5px; }
        .fin-dot.in  { background: #66bb6a; }
        .fin-dot.out { background: #ef5350; }
      `}</style>
    </div>
  );
}

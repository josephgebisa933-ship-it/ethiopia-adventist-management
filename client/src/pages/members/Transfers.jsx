/**
 * Transfers.jsx — membership transfer requests.
 * Pending requests can be approved or rejected. Approving a transfer moves
 * the member to the destination church (handled server-side).
 */
import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineArrowLeft } from 'react-icons/hi2';
import PageHeader from '../../components/common/PageHeader.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import Modal from '../../components/common/Modal.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import FormField from '../../components/common/FormField.jsx';
import * as membersApi from '../../api/membersApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate } from '../../utils/formatters.js';

const STATUS_FILTERS = ['pending', 'approved', 'rejected', 'all'];

export default function Transfers() {
  const { hasPermission } = useAuth();
  const canReview = hasPermission('member:transfer:approve');

  const [transfers, setTransfers] = useState([]);
  const [total,     setTotal]     = useState(0);
  const [page,      setPage]      = useState(1);
  const [status,    setStatus]    = useState('pending');
  const [loading,   setLoading]   = useState(true);
  const [error,    setError]     = useState('');
  const [toast,     setToast]     = useState('');

  const [reviewT,  setReviewT]  = useState(null);
  const [review,   setReview]   = useState({ action: 'approved', review_note: '', effective_date: '' });
  const [saving,   setSaving]   = useState(false);
  const [reviewErr, setReviewErr] = useState('');

  const LIMIT = 25;

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await membersApi.getTransfers({ page, limit: LIMIT, status });
      setTransfers(r.data.data.transfers);
      setTotal(r.data.data.pagination.total);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load transfers.');
    } finally { setLoading(false); }
  }, [page, status]);

  useEffect(() => { load(); }, [load]);

  const openReview = (t) => {
    setReviewT(t);
    setReview({ action: 'approved', review_note: '', effective_date: '' });
    setReviewErr('');
  };

  const handleReview = async (e) => {
    e.preventDefault();
    if (!reviewT) return;
    setSaving(true); setReviewErr('');
    try {
      await membersApi.reviewTransfer(reviewT.id, {
        action: review.action,
        review_note: review.review_note || undefined,
        effective_date: review.effective_date || undefined,
      });
      setToast(`Transfer ${review.action}.`);
      setReviewT(null);
      load();
    } catch (err) {
      setReviewErr(err?.response?.data?.message || 'Review failed.');
    } finally { setSaving(false); }
  };

  const columns = [
    {
      key: 'name', label: 'Member',
      render: r => (
        <span style={{ fontWeight: 600, fontSize: '.9rem' }}>
          {r.first_name} {r.last_name}
          <span style={{ display: 'block', fontSize: '.74rem', color: 'var(--color-muted)', fontWeight: 400 }}>
            {r.membership_number}
          </span>
        </span>
      ),
    },
    {
      key: 'route', label: 'From → To',
      render: r => (
        <span style={{ fontSize: '.84rem' }}>
          {r.from_church} <strong style={{ color: 'var(--color-primary)' }}>→</strong> {r.to_church}
        </span>
      ),
    },
    { key: 'reason', label: 'Reason', render: r => r.reason || '—' },
    { key: 'requested_by_name', label: 'Requested By', render: r => r.requested_by_name || '—' },
    { key: 'requested_at', label: 'Requested', render: r => formatDate(r.requested_at) },
    {
      key: 'reviewed', label: 'Reviewed',
      render: r => r.reviewed_at ? `${formatDate(r.reviewed_at)}${r.reviewed_by_name ? ` — ${r.reviewed_by_name}` : ''}` : '—',
    },
    { key: 'status', label: 'Status', render: r => <StatusBadge status={r.status} />, style: { width: 100 } },
    {
      key: 'actions', label: '', style: { width: 90, textAlign: 'right' },
      render: r => r.status === 'pending' && canReview ? (
        <button className="btn-primary-amms" style={{ padding: '3px 10px', fontSize: '.78rem' }}
          onClick={() => openReview(r)}>Review</button>
      ) : null,
    },
  ];

  return (
    <div>
      <PageHeader title="Membership Transfers" subtitle="Transfer requests require explicit approval before taking effect.">
        <Link to="/members" className="btn-outline-amms" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <HiOutlineArrowLeft size={16} /> Back to Members
        </Link>
      </PageHeader>

      {error && <div className="mb-3"><AlertMessage type="error" message={error} onDismiss={() => setError('')} /></div>}
      {toast && <div className="mb-3"><AlertMessage type="success" message={toast} onDismiss={() => setToast('')} /></div>}

      <div className="amms-card" style={{ padding: '1.25rem' }}>
        <div className="d-flex gap-2 flex-wrap mb-3">
          {STATUS_FILTERS.map(f => (
            <button key={f} className={`filter-chip ${status === f ? 'filter-chip-active' : ''}`}
              onClick={() => { setStatus(f); setPage(1); }}>
              {f[0].toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>

        <DataTable
          columns={columns} data={transfers} total={total}
          page={page} limit={LIMIT} loading={loading}
          onPageChange={setPage}
          emptyMessage="No transfer requests for this filter."
        />
      </div>

      {/* Review modal */}
      <Modal open={!!reviewT} title="Review Transfer Request" onClose={() => setReviewT(null)} size="sm">
        {reviewT && (
          <form onSubmit={handleReview} noValidate>
            {reviewErr && <div className="mb-3"><AlertMessage type="error" message={reviewErr} onDismiss={() => setReviewErr('')} /></div>}

            <div className="alert-amms info" style={{ marginBottom: '1rem', fontSize: '.82rem' }}>
              <strong>{reviewT.first_name} {reviewT.last_name}</strong> ({reviewT.membership_number})<br />
              {reviewT.from_church} → {reviewT.to_church}<br />
              Requested by {reviewT.requested_by_name} on {formatDate(reviewT.requested_at)}.
            </div>

            {reviewT.reason && (
              <p style={{ fontSize: '.82rem', color: 'var(--color-text-secondary)' }}>
                Reason: {reviewT.reason}
              </p>
            )}

            <FormField label="Decision" name="action" type="select" value={review.action}
              onChange={e => setReview(r => ({ ...r, action: e.target.value }))}
              options={[{ value: 'approved', label: 'Approve' }, { value: 'rejected', label: 'Reject' }]} />

            <FormField label="Effective Date" name="effective_date" type="date"
              value={review.effective_date}
              onChange={e => setReview(r => ({ ...r, effective_date: e.target.value }))}
              hint="Optional — defaults to the request's effective date or today." />

            <FormField label="Review Note" name="review_note" type="textarea"
              value={review.review_note}
              onChange={e => setReview(r => ({ ...r, review_note: e.target.value }))} />

            <div className="d-flex gap-2 justify-content-end mt-3">
              <button type="button" className="btn-outline-amms" onClick={() => setReviewT(null)} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="btn-primary-amms" disabled={saving}
                style={review.action === 'rejected' ? { background: 'var(--color-danger, #c62828)' } : undefined}>
                {saving ? 'Processing…' : review.action === 'approved' ? 'Approve Transfer' : 'Reject Transfer'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <style>{`
        .filter-chip {
          border: 1.5px solid var(--color-border); background: #fff; color: var(--color-text-secondary);
          border-radius: var(--radius-full); padding: .28rem .85rem; font-size: .78rem; font-weight: 600; cursor: pointer;
        }
        .filter-chip:hover { border-color: var(--color-primary-light); }
        .filter-chip-active { background: var(--color-primary); border-color: var(--color-primary); color: #fff; }
      `}</style>
    </div>
  );
}

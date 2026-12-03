/**
 * Recruitment.jsx — pastor recruitment pipeline.
 * submitted → screening → interview → offer → hired | rejected | withdrawn.
 * Marking "hired" is a review decision; employing the pastor is done from
 * the Pastors directory.
 */
import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineArrowLeft, HiOutlinePlus } from 'react-icons/hi2';
import PageHeader from '../../components/common/PageHeader.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import Modal from '../../components/common/Modal.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import FormField from '../../components/common/FormField.jsx';
import ApplicationForm from './ApplicationForm.jsx';
import * as pastorsApi from '../../api/pastorsApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate } from '../../utils/formatters.js';

const PIPELINE = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'screening', label: 'Screening' },
  { value: 'interview', label: 'Interview' },
  { value: 'offer',     label: 'Offer' },
  { value: 'hired',     label: 'Hired' },
  { value: 'rejected',  label: 'Rejected' },
  { value: 'withdrawn', label: 'Withdrawn' },
  { value: 'all',       label: 'All' },
];

const REVIEW_TARGETS = [
  { value: 'screening', label: 'Move to Screening' },
  { value: 'interview', label: 'Move to Interview' },
  { value: 'offer',     label: 'Extend Offer' },
  { value: 'hired',     label: 'Hired' },
  { value: 'rejected',  label: 'Reject' },
  { value: 'withdrawn', label: 'Mark Withdrawn' },
];

const OPEN_STATUSES = ['submitted', 'screening', 'interview', 'offer'];

export default function Recruitment() {
  const { hasPermission } = useAuth();
  const canSubmit = hasPermission('pastor:recruit');
  const canReview = hasPermission('pastor:recruit:approve');

  const [apps,    setApps]    = useState([]);
  const [total,   setTotal]   = useState(0);
  const [page,    setPage]    = useState(1);
  const [search,  setSearch]  = useState('');
  const [status,  setStatus]  = useState('submitted');
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [toast,   setToast]   = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [reviewA,    setReviewA]    = useState(null);
  const [reviewForm, setReviewForm] = useState({ status: '', review_note: '' });
  const [saving,     setSaving]     = useState(false);
  const [reviewErr,  setReviewErr]  = useState('');

  const LIMIT = 25;

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await pastorsApi.getApplications({
        page, limit: LIMIT, status, search: search || undefined,
      });
      setApps(r.data.data.applications);
      setTotal(r.data.data.pagination.total);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load applications.');
    } finally { setLoading(false); }
  }, [page, search, status]);

  useEffect(() => { load(); }, [load]);

  const openReview = (a) => {
    setReviewA(a);
    setReviewForm({ status: '', review_note: '' });
    setReviewErr('');
  };

  const handleReview = async (e) => {
    e.preventDefault();
    if (!reviewForm.status) { setReviewErr('Select a decision.'); return; }
    setSaving(true); setReviewErr('');
    try {
      await pastorsApi.reviewApplication(reviewA.id, {
        status: reviewForm.status,
        review_note: reviewForm.review_note || undefined,
      });
      setToast(`Application moved to "${reviewForm.status}".`);
      setReviewA(null);
      load();
    } catch (err) {
      setReviewErr(err?.response?.data?.message || 'Review failed.');
    } finally { setSaving(false); }
  };

  const columns = [
    {
      key: 'name', label: 'Applicant',
      render: r => (
        <span style={{ fontWeight: 600, fontSize: '.9rem' }}>
          {[r.first_name, r.middle_name, r.last_name].filter(Boolean).join(' ')}
          {r.phone_primary && (
            <span style={{ display: 'block', fontSize: '.74rem', color: 'var(--color-muted)', fontWeight: 400 }}>
              {r.phone_primary}{r.email ? ` · ${r.email}` : ''}
            </span>
          )}
        </span>
      ),
    },
    { key: 'position_sought', label: 'Position' },
    { key: 'org_name', label: 'Organization' },
    {
      key: 'qualification', label: 'Qualification',
      render: r => (
        <span style={{ fontSize: '.8rem' }}>
          {r.ordination_status !== 'none' ? r.ordination_status : 'Lay'}
          {r.education_level && r.education_level !== 'none' ? ` · ${r.education_level.replace(/_/g, ' ')}` : ''}
          {r.experience_years != null ? ` · ${r.experience_years} yrs` : ''}
        </span>
      ),
    },
    { key: 'applied_date', label: 'Applied', render: r => formatDate(r.applied_date) },
    { key: 'status', label: 'Status', render: r => <StatusBadge status={r.status} />, style: { width: 110 } },
    {
      key: 'actions', label: '', style: { width: 90, textAlign: 'right' },
      render: r => OPEN_STATUSES.includes(r.status) && canReview ? (
        <button className="btn-primary-amms" style={{ padding: '3px 10px', fontSize: '.78rem' }}
          onClick={() => openReview(r)}>Review</button>
      ) : null,
    },
  ];

  return (
    <div>
      <PageHeader title="Pastor Recruitment" subtitle="Recruitment pipeline: submitted → screening → interview → offer → hired.">
        <Link to="/pastors" className="btn-outline-amms" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <HiOutlineArrowLeft size={16} /> Pastors
        </Link>
        {canSubmit && (
          <button className="btn-primary-amms" onClick={() => setShowCreate(true)}>
            <HiOutlinePlus size={16} /> New Application
          </button>
        )}
      </PageHeader>

      {error && <div className="mb-3"><AlertMessage type="error" message={error} onDismiss={() => setError('')} /></div>}
      {toast && <div className="mb-3"><AlertMessage type="success" message={toast} onDismiss={() => setToast('')} /></div>}

      <div className="amms-card" style={{ padding: '1.25rem' }}>
        <div className="d-flex gap-2 flex-wrap mb-3">
          {PIPELINE.map(f => (
            <button key={f.value}
              className={`filter-chip ${status === f.value ? 'filter-chip-active' : ''}`}
              onClick={() => { setStatus(f.value); setPage(1); }}>
              {f.label}
            </button>
          ))}
        </div>

        <DataTable
          columns={columns} data={apps} total={total}
          page={page} limit={LIMIT} loading={loading}
          onPageChange={setPage}
          onSearch={s => { setSearch(s); setPage(1); }}
          searchPlaceholder="Search by name or position…"
          emptyMessage="No applications for this filter."
        />
      </div>

      {/* New application */}
      <Modal open={showCreate} title="New Pastor Application" onClose={() => setShowCreate(false)} size="lg">
        <ApplicationForm
          onSaved={() => { setShowCreate(false); setToast('Application submitted.'); load(); }}
          onCancel={() => setShowCreate(false)} />
      </Modal>

      {/* Review */}
      <Modal open={!!reviewA} title="Review Application" onClose={() => setReviewA(null)} size="sm">
        {reviewA && (
          <form onSubmit={handleReview} noValidate>
            {reviewErr && <div className="mb-3"><AlertMessage type="error" message={reviewErr} onDismiss={() => setReviewErr('')} /></div>}

            <div className="alert-amms info" style={{ marginBottom: '1rem', fontSize: '.82rem' }}>
              <strong>{[reviewA.first_name, reviewA.last_name].filter(Boolean).join(' ')}</strong> — {reviewA.position_sought}<br />
              {reviewA.org_name} · Applied {formatDate(reviewA.applied_date)}<br />
              Current status: <strong>{reviewA.status}</strong>
            </div>

            {reviewA.motivation && (
              <p style={{ fontSize: '.82rem', color: 'var(--color-text-secondary)', background: 'var(--color-bg)', padding: '.6rem .8rem', borderRadius: 'var(--radius-md)' }}>
                “{reviewA.motivation}”
              </p>
            )}

            <FormField label="Decision" name="status" type="select" value={reviewForm.status}
              onChange={e => setReviewForm(f => ({ ...f, status: e.target.value }))}
              options={REVIEW_TARGETS} />

            <FormField label="Review Note" name="review_note" type="textarea" value={reviewForm.review_note}
              onChange={e => setReviewForm(f => ({ ...f, review_note: e.target.value }))}
              placeholder="Interview outcome, references checked, committee decision…" />

            <div className="d-flex gap-2 justify-content-end mt-3">
              <button type="button" className="btn-outline-amms" onClick={() => setReviewA(null)} disabled={saving}>Cancel</button>
              <button type="submit" className="btn-primary-amms" disabled={saving}
                style={['rejected', 'withdrawn'].includes(reviewForm.status) ? { background: 'var(--color-danger, #c62828)' } : undefined}>
                {saving ? 'Processing…' : 'Apply Decision'}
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

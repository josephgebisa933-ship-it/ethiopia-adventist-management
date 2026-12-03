/**
 * Members.jsx — membership management page.
 * Features: list (filter by status/gender), search, register, edit, detail,
 * approve, status change, transfer request, and member stats.
 */
import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { HiOutlinePlus } from 'react-icons/hi2';
import PageHeader from '../../components/common/PageHeader.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import Modal from '../../components/common/Modal.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import MemberForm from './MemberForm.jsx';
import MemberDetail from './MemberDetail.jsx';
import TransferForm from './TransferForm.jsx';
import StatusForm from './StatusForm.jsx';
import * as membersApi from '../../api/membersApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate } from '../../utils/formatters.js';

const STATUS_FILTERS = [
  { value: 'active',           label: 'Active' },
  { value: 'pending_approval', label: 'Pending' },
  { value: 'transferred_out',  label: 'Transferred' },
  { value: 'missing',          label: 'Missing' },
  { value: 'deceased',         label: 'Deceased' },
  { value: 'removed',          label: 'Removed' },
  { value: 'suspended',        label: 'Suspended' },
  { value: 'all',              label: 'All' },
];

export default function Members() {
  const { hasPermission, user } = useAuth();
  const canCreate   = hasPermission('member:create');
  const canApprove  = hasPermission('member:approve');
  const canTransfer = hasPermission('member:transfer');
  const canStatus   = hasPermission('member:status');

  const [members,   setMembers]   = useState([]);
  const [total,     setTotal]     = useState(0);
  const [page,      setPage]      = useState(1);
  const [search,    setSearch]    = useState('');
  const [status,    setStatus]    = useState('active');
  const [gender,    setGender]    = useState('');
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');
  const [toast,     setToast]     = useState('');
  const [stats,     setStats]     = useState(null);

  const [showCreate,  setShowCreate]  = useState(false);
  const [editMember,  setEditMember]  = useState(null);
  const [detailId,    setDetailId]    = useState(null);
  const [approveM,    setApproveM]    = useState(null);
  const [approving,   setApproving]   = useState(false);
  const [statusM,     setStatusM]     = useState(null);
  const [transferM,   setTransferM]   = useState(null);

  const LIMIT = 25;

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await membersApi.getMembers({
        page, limit: LIMIT,
        search: search || undefined,
        status,
        gender: gender || undefined,
      });
      setMembers(r.data.data.members);
      setTotal(r.data.data.pagination.total);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load members.');
    } finally { setLoading(false); }
  }, [page, search, status, gender]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    membersApi.getMemberStats()
      .then(r => setStats(r.data.data))
      .catch(() => {});
  }, []);

  const handleSaved = (m, msg) => {
    setShowCreate(false); setEditMember(null);
    setToast(msg || `Member "${[m.first_name, m.last_name].join(' ')}" saved.`);
    load();
    membersApi.getMemberStats().then(r => setStats(r.data.data)).catch(() => {});
  };

  const handleApprove = async () => {
    if (!approveM) return;
    setApproving(true);
    try {
      await membersApi.approveMember(approveM.id);
      setToast(`Membership ${approveM.membership_number} approved.`);
      setApproveM(null); setDetailId(null);
      load();
      membersApi.getMemberStats().then(r => setStats(r.data.data)).catch(() => {});
    } catch (err) {
      setError(err?.response?.data?.message || 'Approval failed.');
      setApproveM(null);
    } finally { setApproving(false); }
  };

  const fullName = (r) => [r.first_name, r.middle_name, r.last_name].filter(Boolean).join(' ');

  const columns = [
    {
      key: 'name', label: 'Name',
      render: (row) => (
        <button onClick={() => setDetailId(row.id)}
          style={{ background:'none',border:'none',cursor:'pointer',padding:0,textAlign:'left',
                   color:'var(--color-primary)',fontWeight:600,fontSize:'.9rem' }}>
          {fullName(row)}
        </button>
      ),
    },
    { key: 'membership_number', label: 'Member No.', style: { whiteSpace: 'nowrap' } },
    { key: 'church_name', label: 'Church' },
    { key: 'gender', label: 'Gender', render: r => r.gender ? r.gender[0].toUpperCase() + r.gender.slice(1) : '—', style: { width: 80 } },
    { key: 'phone_primary', label: 'Phone', render: r => r.phone_primary || '—' },
    { key: 'city', label: 'City', render: r => r.city || '—' },
    { key: 'status', label: 'Status', render: r => <StatusBadge status={r.status} />, style: { width: 110 } },
    { key: 'admission_date', label: 'Admitted', render: r => formatDate(r.admission_date) },
    {
      key: 'actions', label: '', style: { width: 80, textAlign: 'right' },
      render: (row) => (
        <button className="btn-outline-amms" style={{ padding:'3px 10px',fontSize:'.78rem' }}
          onClick={() => setDetailId(row.id)}>View</button>
      ),
    },
  ];

  const statCards = stats ? [
    { label: 'Total Records', value: Number(stats.total) || 0,        cls: 'stat-total' },
    { label: 'Active',        value: Number(stats.active) || 0,       cls: 'stat-active' },
    { label: 'Pending',      value: Number(stats.pending) || 0,       cls: 'stat-pending' },
    { label: 'Transferred',  value: Number(stats.transferred) || 0,   cls: 'stat-transferred' },
    { label: 'Deceased',     value: Number(stats.deceased) || 0,     cls: 'stat-muted' },
    { label: 'Active ♂ / ♀', value: `${Number(stats.male) || 0} / ${Number(stats.female) || 0}`, cls: 'stat-gender' },
  ] : [];

  return (
    <div>
      <PageHeader
        title="Membership Management"
        subtitle="Register, approve, and track church members. Transfers require explicit approval.">
        {canTransfer && (
          <Link to="/members/transfers" className="btn-outline-amms" style={{ textDecoration: 'none' }}>
            Transfer Requests
          </Link>
        )}
        {canCreate && (
          <button className="btn-primary-amms" onClick={() => setShowCreate(true)}>
            <HiOutlinePlus size={16} /> Register Member
          </button>
        )}
      </PageHeader>

      {error && <div className="mb-3"><AlertMessage type="error" message={error} onDismiss={() => setError('')} /></div>}
      {toast && <div className="mb-3"><AlertMessage type="success" message={toast} onDismiss={() => setToast('')} /></div>}

      {/* Stats */}
      {stats && (
        <div className="members-stats-grid">
          {statCards.map(s => (
            <div key={s.label} className={`member-stat-card ${s.cls}`}>
              <div className="member-stat-value">{s.value}</div>
              <div className="member-stat-label">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      <div className="amms-card" style={{ padding: '1.25rem' }}>
        {/* Filters */}
        <div className="d-flex gap-2 flex-wrap mb-3" role="group" aria-label="Status filters">
          {STATUS_FILTERS.map(f => (
            <button key={f.value}
              className={`filter-chip ${status === f.value ? 'filter-chip-active' : ''}`}
              onClick={() => { setStatus(f.value); setPage(1); }}>
              {f.label}
            </button>
          ))}
          <select className="form-select form-select-sm" style={{ width: 'auto' }}
            value={gender} onChange={e => { setGender(e.target.value); setPage(1); }} aria-label="Gender filter">
            <option value="">Any gender</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </div>

        <DataTable
          columns={columns} data={members} total={total}
          page={page} limit={LIMIT} loading={loading}
          onPageChange={setPage}
          onSearch={s => { setSearch(s); setPage(1); }}
          searchPlaceholder="Search by name, member no., or phone…"
          emptyMessage="No members found for this filter."
        />
      </div>

      {/* Create */}
      <Modal open={showCreate} title="Register New Member" onClose={() => setShowCreate(false)} size="lg">
        <MemberForm onSaved={m => handleSaved(m, `Member "${[m.first_name, m.last_name].join(' ')}" registered — pending approval.`)}
          onCancel={() => setShowCreate(false)} />
      </Modal>

      {/* Edit */}
      <Modal open={!!editMember} title="Edit Member" onClose={() => setEditMember(null)} size="lg">
        {editMember && (
          <MemberForm initial={editMember}
            onSaved={m => handleSaved(m)}
            onCancel={() => { setEditMember(null); setDetailId(editMember.id); }} />
        )}
      </Modal>

      {/* Detail */}
      <Modal open={!!detailId} title="Member Details" onClose={() => setDetailId(null)} size="lg">
        {detailId && (
          <MemberDetail
            memberId={detailId}
            permissions={user?.permissions || []}
            onEdit={m => { setDetailId(null); setEditMember(m); }}
            onApprove={m => { setDetailId(null); setApproveM(m); }}
            onStatusChange={m => { setDetailId(null); setStatusM(m); }}
            onTransfer={m => { setDetailId(null); setTransferM(m); }}
          />
        )}
      </Modal>

      {/* Approve */}
      <ConfirmDialog
        open={!!approveM}
        title="Approve Membership"
        message={`Activate membership of "${approveM ? [approveM.first_name, approveM.last_name].join(' ') : ''}" (${approveM?.membership_number})? This makes them an active member of ${approveM?.church_name}.`}
        confirmLabel="Approve"
        variant="success"
        onConfirm={handleApprove}
        onCancel={() => { setApproveM(null); setDetailId(null); }}
        loading={approving}
      />

      {/* Status change */}
      <Modal open={!!statusM} title="Change Member Status" onClose={() => setStatusM(null)} size="sm">
        {statusM && (
          <StatusForm member={statusM}
            onSaved={m => { setStatusM(null); setToast(`Status of ${m.membership_number} updated.`); load(); setDetailId(m.id); }}
            onCancel={() => { setStatusM(null); setDetailId(statusM.id); }} />
        )}
      </Modal>

      {/* Transfer request */}
      <Modal open={!!transferM} title="Request Membership Transfer" onClose={() => setTransferM(null)} size="sm">
        {transferM && (
          <TransferForm member={transferM}
            onSaved={() => { setTransferM(null); setToast('Transfer request submitted — pending approval.'); setDetailId(transferM.id); }}
            onCancel={() => { setTransferM(null); setDetailId(transferM.id); }} />
        )}
      </Modal>

      <style>{`
        .members-stats-grid {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
          gap: .75rem; margin-bottom: 1.25rem;
        }
        .member-stat-card {
          background: #fff; border: 1px solid var(--color-border);
          border-radius: var(--radius-md); padding: .9rem 1rem;
          border-left: 4px solid var(--color-primary);
        }
        .member-stat-card.stat-active      { border-left-color: #2e7d32; }
        .member-stat-card.stat-pending     { border-left-color: #f9a825; }
        .member-stat-card.stat-transferred { border-left-color: #7b1fa2; }
        .member-stat-card.stat-muted       { border-left-color: #9e9e9e; }
        .member-stat-card.stat-gender      { border-left-color: #0288d1; }
        .member-stat-value { font-size: 1.5rem; font-weight: 800; color: var(--color-text); line-height: 1.1; }
        .member-stat-label { font-size: .72rem; font-weight: 600; color: var(--color-muted); text-transform: uppercase; letter-spacing: .04em; margin-top: .15rem; }
        .filter-chip {
          border: 1.5px solid var(--color-border); background: #fff; color: var(--color-text-secondary);
          border-radius: var(--radius-full); padding: .28rem .85rem; font-size: .78rem; font-weight: 600; cursor: pointer;
        }
        .filter-chip:hover { border-color: var(--color-primary-light); }
        .filter-chip-active {
          background: var(--color-primary); border-color: var(--color-primary); color: #fff;
        }
      `}</style>
    </div>
  );
}

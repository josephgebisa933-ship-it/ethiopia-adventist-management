/**
 * Pastors.jsx — pastor directory.
 * Features: stats, filter, search, register, edit, detail (employments + history),
 * create employment, end employment.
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
import FormField from '../../components/common/FormField.jsx';
import PastorForm from './PastorForm.jsx';
import PastorDetail from './PastorDetail.jsx';
import EmploymentForm from './EmploymentForm.jsx';
import * as pastorsApi from '../../api/pastorsApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate } from '../../utils/formatters.js';

const STATUS_FILTERS = [
  { value: 'active',   label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'retired',  label: 'Retired' },
  { value: 'all',      label: 'All' },
];

export default function Pastors() {
  const { hasPermission, user } = useAuth();
  const canCreate    = hasPermission('pastor:create');
  const canEmploy    = hasPermission('pastor:employ');
  const canRecruit   = hasPermission('pastor:read');

  const [pastors, setPastors] = useState([]);
  const [total,   setTotal]   = useState(0);
  const [page,    setPage]    = useState(1);
  const [search,  setSearch]  = useState('');
  const [status,  setStatus]  = useState('active');
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [toast,   setToast]   = useState('');
  const [stats,   setStats]   = useState(null);

  const [showCreate, setShowCreate] = useState(false);
  const [editPastor, setEditPastor] = useState(null);
  const [detailId,   setDetailId]   = useState(null);
  const [employP,    setEmployP]    = useState(null);
  const [endEmp,     setEndEmp]     = useState(null);
  const [endForm,    setEndForm]    = useState({ end_date: '', end_reason: '' });
  const [ending,     setEnding]     = useState(false);
  const [endErr,     setEndErr]     = useState('');

  const LIMIT = 25;

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await pastorsApi.getPastors({
        page, limit: LIMIT, search: search || undefined, status,
      });
      setPastors(r.data.data.pastors);
      setTotal(r.data.data.pagination.total);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load pastors.');
    } finally { setLoading(false); }
  }, [page, search, status]);

  useEffect(() => { load(); }, [load]);

  const refreshStats = () =>
    pastorsApi.getPastorStats().then(r => setStats(r.data.data)).catch(() => {});
  useEffect(() => { refreshStats(); }, []);

  const handleSaved = (p, msg) => {
    setShowCreate(false); setEditPastor(null);
    setToast(msg || `Pastor "${[p.first_name, p.last_name].join(' ')}" saved.`);
    load(); refreshStats();
    if (p.id) setDetailId(p.id);
  };

  const openEndEmployment = (e) => {
    setEndEmp(e);
    setEndForm({ end_date: new Date().toISOString().slice(0, 10), end_reason: '' });
    setEndErr('');
  };

  const handleEndEmployment = async (ev) => {
    ev.preventDefault();
    if (!endEmp) return;
    setEnding(true); setEndErr('');
    try {
      await pastorsApi.endEmployment(endEmp.id, {
        end_date: endForm.end_date || undefined,
        end_reason: endForm.end_reason || undefined,
      });
      setToast(`Employment of ${endEmp.pastor_name} ended.`);
      setEndEmp(null); setDetailId(null);
      load(); refreshStats();
    } catch (err) {
      setEndErr(err?.response?.data?.message || 'Failed to end employment.');
    } finally { setEnding(false); }
  };

  const fullName = (r) => [r.first_name, r.middle_name, r.last_name].filter(Boolean).join(' ');

  const columns = [
    {
      key: 'name', label: 'Pastor',
      render: (row) => (
        <button onClick={() => setDetailId(row.id)}
          style={{ background:'none',border:'none',cursor:'pointer',padding:0,textAlign:'left',
                   color:'var(--color-primary)',fontWeight:600,fontSize:'.9rem' }}>
          {fullName(row)}
        </button>
      ),
    },
    {
      key: 'ordination_status', label: 'Ordination',
      render: r => r.ordination_status === 'none' ? 'Lay' : r.ordination_status[0].toUpperCase() + r.ordination_status.slice(1),
      style: { width: 100 },
    },
    { key: 'current_position', label: 'Current Position', render: r => r.current_position || '—' },
    { key: 'current_org_name', label: 'Organization', render: r => r.current_org_name || '—' },
    { key: 'phone_primary', label: 'Phone', render: r => r.phone_primary || '—' },
    { key: 'employed_since', label: 'Since', render: r => formatDate(r.employed_since) },
    { key: 'status', label: 'Status', render: r => <StatusBadge status={r.status} />, style: { width: 90 } },
    {
      key: 'actions', label: '', style: { width: 80, textAlign: 'right' },
      render: (row) => (
        <button className="btn-outline-amms" style={{ padding:'3px 10px',fontSize:'.78rem' }}
          onClick={() => setDetailId(row.id)}>View</button>
      ),
    },
  ];

  const statCards = stats ? [
    { label: 'Pastors',     value: Number(stats.total) || 0,    cls: 'pstat-total' },
    { label: 'Active',      value: Number(stats.active) || 0,  cls: 'pstat-active' },
    { label: 'Employed',    value: Number(stats.employed) || 0, cls: 'pstat-employed' },
    { label: 'Ordained',    value: Number(stats.ordained) || 0, cls: 'pstat-ordained' },
    { label: 'Licensed',    value: Number(stats.licensed) || 0, cls: 'pstat-licensed' },
    { label: 'Open Applications', value: Number(stats.pending_apps) || 0, cls: 'pstat-pending' },
  ] : [];

  return (
    <div>
      <PageHeader
        title="Pastor Directory"
        subtitle="Ministerial records, employment history, and ordination details.">
        {canRecruit && (
          <Link to="/pastors/recruitment" className="btn-outline-amms" style={{ textDecoration: 'none' }}>
            Recruitment
          </Link>
        )}
        {canCreate && (
          <button className="btn-primary-amms" onClick={() => setShowCreate(true)}>
            <HiOutlinePlus size={16} /> Register Pastor
          </button>
        )}
      </PageHeader>

      {error && <div className="mb-3"><AlertMessage type="error" message={error} onDismiss={() => setError('')} /></div>}
      {toast && <div className="mb-3"><AlertMessage type="success" message={toast} onDismiss={() => setToast('')} /></div>}

      {stats && (
        <div className="pastors-stats-grid">
          {statCards.map(s => (
            <div key={s.label} className={`pastor-stat-card ${s.cls}`}>
              <div className="pastor-stat-value">{s.value}</div>
              <div className="pastor-stat-label">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      <div className="amms-card" style={{ padding: '1.25rem' }}>
        <div className="d-flex gap-2 flex-wrap mb-3">
          {STATUS_FILTERS.map(f => (
            <button key={f.value}
              className={`filter-chip ${status === f.value ? 'filter-chip-active' : ''}`}
              onClick={() => { setStatus(f.value); setPage(1); }}>
              {f.label}
            </button>
          ))}
        </div>

        <DataTable
          columns={columns} data={pastors} total={total}
          page={page} limit={LIMIT} loading={loading}
          onPageChange={setPage}
          onSearch={s => { setSearch(s); setPage(1); }}
          searchPlaceholder="Search by name or phone…"
          emptyMessage="No pastors found for this filter."
        />
      </div>

      {/* Create */}
      <Modal open={showCreate} title="Register Pastor" onClose={() => setShowCreate(false)} size="lg">
        <PastorForm onSaved={p => handleSaved(p, `Pastor "${[p.first_name, p.last_name].join(' ')}" registered.`)}
          onCancel={() => setShowCreate(false)} />
      </Modal>

      {/* Edit */}
      <Modal open={!!editPastor} title="Edit Pastor" onClose={() => setEditPastor(null)} size="lg">
        {editPastor && (
          <PastorForm initial={editPastor}
            onSaved={p => handleSaved(p)}
            onCancel={() => { setEditPastor(null); setDetailId(editPastor.id); }} />
        )}
      </Modal>

      {/* Detail */}
      <Modal open={!!detailId} title="Pastor Details" onClose={() => setDetailId(null)} size="lg">
        {detailId && (
          <PastorDetail
            pastorId={detailId}
            permissions={user?.permissions || []}
            onEdit={p => { setDetailId(null); setEditPastor(p); }}
            onEmploy={p => { setDetailId(null); setEmployP(p); }}
            onEndEmployment={openEndEmployment}
          />
        )}
      </Modal>

      {/* Employ */}
      <Modal open={!!employP} title="Create Employment" onClose={() => setEmployP(null)} size="sm">
        {employP && (
          <EmploymentForm pastor={employP}
            onSaved={() => { setEmployP(null); setToast('Employment created.'); load(); refreshStats(); setDetailId(employP.id); }}
            onCancel={() => { setEmployP(null); setDetailId(employP.id); }} />
        )}
      </Modal>

      {/* End employment */}
      <Modal open={!!endEmp} title={`End Employment — ${endEmp?.pastor_name || ''}`} onClose={() => setEndEmp(null)} size="sm">
        {endEmp && (
          <form onSubmit={handleEndEmployment} noValidate>
            {endErr && <div className="mb-3"><AlertMessage type="error" message={endErr} onDismiss={() => setEndErr('')} /></div>}

            <div className="alert-amms warning" style={{ marginBottom: '1rem', fontSize: '.82rem' }}>
              Ending <strong>{endEmp.position}</strong> at <strong>{endEmp.org_name}</strong>,
              effective as of the date below. This is recorded permanently in the pastor's history.
            </div>

            <FormField label="End Date" name="end_date" type="date"
              value={endForm.end_date}
              onChange={e => setEndForm(f => ({ ...f, end_date: e.target.value }))} required />

            <FormField label="Reason" name="end_reason" type="textarea"
              value={endForm.end_reason}
              onChange={e => setEndForm(f => ({ ...f, end_reason: e.target.value }))}
              placeholder="e.g. Accepted call to another district, retirement, study leave." />

            <div className="d-flex gap-2 justify-content-end mt-3">
              <button type="button" className="btn-outline-amms" onClick={() => setEndEmp(null)} disabled={ending}>Cancel</button>
              <button type="submit" className="btn-primary-amms" disabled={ending}
                style={{ background: 'var(--color-danger, #c62828)' }}>
                {ending ? 'Processing…' : 'End Employment'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <style>{`
        .pastors-stats-grid {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
          gap: .75rem; margin-bottom: 1.25rem;
        }
        .pastor-stat-card {
          background: #fff; border: 1px solid var(--color-border);
          border-radius: var(--radius-md); padding: .9rem 1rem;
          border-left: 4px solid var(--color-primary);
        }
        .pastor-stat-card.pstat-active    { border-left-color: #2e7d32; }
        .pastor-stat-card.pstat-employed   { border-left-color: #0288d1; }
        .pastor-stat-card.pstat-ordained   { border-left-color: #7b1fa2; }
        .pastor-stat-card.pstat-licensed   { border-left-color: #f57c00; }
        .pastor-stat-card.pstat-pending    { border-left-color: #f9a825; }
        .pastor-stat-value { font-size: 1.5rem; font-weight: 800; color: var(--color-text); line-height: 1.1; }
        .pastor-stat-label { font-size: .72rem; font-weight: 600; color: var(--color-muted); text-transform: uppercase; letter-spacing: .04em; margin-top: .15rem; }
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

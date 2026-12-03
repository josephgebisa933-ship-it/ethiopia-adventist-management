/**
 * Organizations.jsx — main organizations management page.
 * Features: list table, create/edit modal, detail panel, archive with confirm.
 */
import React, { useEffect, useState, useCallback } from 'react';
import { HiOutlinePlus, HiBuildingOffice2 } from 'react-icons/hi2';
import PageHeader from '../../components/common/PageHeader.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import Modal from '../../components/common/Modal.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import OrganizationForm from './OrganizationForm.jsx';
import OrganizationDetail from './OrganizationDetail.jsx';
import * as orgsApi from '../../api/organizationsApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate } from '../../utils/formatters.js';

export default function Organizations() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('org:create');
  const canUpdate = hasPermission('org:update');
  const canDelete = hasPermission('org:deactivate');

  const [orgs,       setOrgs]       = useState([]);
  const [total,      setTotal]      = useState(0);
  const [page,       setPage]       = useState(1);
  const [search,     setSearch]     = useState('');
  const [statusFilter, setStatus]   = useState('active');
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState('');
  const [toast,      setToast]      = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [editOrg,    setEditOrg]    = useState(null);
  const [detailId,   setDetailId]   = useState(null);
  const [archiveOrg, setArchiveOrg] = useState(null);
  const [archiving,  setArchiving]  = useState(false);

  const LIMIT = 25;

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await orgsApi.getOrganizations({
        page, limit: LIMIT, search: search || undefined,
        status: statusFilter,
      });
      setOrgs(r.data.data.organizations);
      setTotal(r.data.data.pagination.total);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load organizations.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => { load(); }, [load]);

  const handleSaved = (org) => {
    setShowCreate(false); setEditOrg(null);
    setToast(`Organization "${org.name}" saved successfully.`);
    load();
  };

  const handleArchiveConfirm = async () => {
    if (!archiveOrg) return;
    setArchiving(true);
    try {
      await orgsApi.archiveOrganization(archiveOrg.id);
      setToast(`"${archiveOrg.name}" has been archived.`);
      setArchiveOrg(null); setDetailId(null);
      load();
    } catch (err) {
      setToast(''); setError(err?.response?.data?.message || 'Archive failed.');
      setArchiveOrg(null);
    } finally { setArchiving(false); }
  };

  const columns = [
    {
      key: 'name', label: 'Name',
      render: (row) => (
        <button
          onClick={() => setDetailId(row.id)}
          style={{ background:'none',border:'none',cursor:'pointer',padding:0,textAlign:'left',
                   color:'var(--color-primary)',fontWeight:600,fontSize:'.9rem' }}>
          <HiBuildingOffice2 style={{ marginRight:6, verticalAlign:'middle', opacity:.6 }} />
          {row.name}
        </button>
      ),
    },
    { key: 'org_type_name', label: 'Type' },
    { key: 'parent_name', label: 'Parent', render: r => r.parent_name || <span style={{color:'var(--color-muted)'}}>— Root</span> },
    { key: 'region', label: 'Region', render: r => r.region || '—' },
    { key: 'admin_name', label: 'Administrator', render: r => r.admin_name || '—' },
    {
      key: 'status', label: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
      style: { width: 100 },
    },
    { key: 'registration_date', label: 'Est.', render: r => formatDate(r.registration_date) },
    {
      key: 'actions', label: '',
      style: { width: 90, textAlign: 'right' },
      render: (row) => (
        <div style={{ display:'flex',gap:'.35rem',justifyContent:'flex-end' }}>
          {canUpdate && (
            <button className="btn-outline-amms" style={{ padding:'3px 10px', fontSize:'.78rem' }}
              onClick={() => setEditOrg(row)}>Edit</button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title="Organizations" subtitle="Manage the church organizational hierarchy.">
        {canCreate && (
          <button className="btn-primary-amms" onClick={() => setShowCreate(true)}>
            <HiOutlinePlus size={16} /> New Organization
          </button>
        )}
      </PageHeader>

      {/* Status filter */}
      <div style={{ display:'flex',gap:'.5rem',marginBottom:'1rem',flexWrap:'wrap' }}>
        {['active','inactive','archived','all'].map(s => (
          <button key={s} onClick={() => { setStatus(s); setPage(1); }}
            style={{
              padding:'4px 14px', borderRadius:'var(--radius-full)', fontSize:'.8rem',
              fontWeight:600, cursor:'pointer', border:'1.5px solid',
              background: statusFilter===s ? 'var(--color-primary)' : '#fff',
              color: statusFilter===s ? '#fff' : 'var(--color-primary)',
              borderColor: 'var(--color-primary)',
              textTransform:'capitalize',
            }}>
            {s}
          </button>
        ))}
      </div>

      {error && <div className="mb-3"><AlertMessage type="error" message={error} onDismiss={() => setError('')} /></div>}
      {toast && <div className="mb-3"><AlertMessage type="success" message={toast} onDismiss={() => setToast('')} /></div>}

      <div className="amms-card" style={{ padding: '1.25rem' }}>
        <DataTable
          columns={columns} data={orgs} total={total}
          page={page} limit={LIMIT}
          loading={loading}
          onPageChange={setPage}
          onSearch={(s) => { setSearch(s); setPage(1); }}
          searchPlaceholder="Search by name or code…"
          emptyMessage="No organizations found."
        />
      </div>

      {/* Create modal */}
      <Modal open={showCreate} title="Create Organization" onClose={() => setShowCreate(false)} size="lg">
        <OrganizationForm onSaved={handleSaved} onCancel={() => setShowCreate(false)} />
      </Modal>

      {/* Edit modal */}
      <Modal open={!!editOrg} title="Edit Organization" onClose={() => setEditOrg(null)} size="lg">
        {editOrg && (
          <OrganizationForm initial={editOrg} onSaved={handleSaved} onCancel={() => setEditOrg(null)} />
        )}
      </Modal>

      {/* Detail panel */}
      <Modal open={!!detailId} title="Organization Details" onClose={() => setDetailId(null)} size="md">
        {detailId && (
          <OrganizationDetail
            orgId={detailId}
            onEdit={(org) => { setDetailId(null); setEditOrg(org); }}
            onArchive={(org) => { setDetailId(null); setArchiveOrg(org); }}
            onClose={() => setDetailId(null)}
          />
        )}
      </Modal>

      {/* Archive confirm */}
      <ConfirmDialog
        open={!!archiveOrg}
        title="Archive Organization"
        message={`Archive "${archiveOrg?.name}"? It will be deactivated and hidden. This can be reviewed later by an administrator.`}
        confirmLabel="Archive"
        onConfirm={handleArchiveConfirm}
        onCancel={() => setArchiveOrg(null)}
        loading={archiving}
        variant="danger"
      />
    </div>
  );
}

/**
 * Users.jsx — user management page.
 * Features: list, search, create, edit, detail, assign role, deactivate.
 */
import React, { useState, useEffect, useCallback } from 'react';
import { HiOutlinePlus } from 'react-icons/hi2';
import PageHeader from '../../components/common/PageHeader.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import Modal from '../../components/common/Modal.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import UserForm from './UserForm.jsx';
import UserDetail from './UserDetail.jsx';
import AssignRoleForm from './AssignRoleForm.jsx';
import * as usersApi from '../../api/usersApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate } from '../../utils/formatters.js';

export default function Users() {
  const { hasPermission, user: me } = useAuth();
  const canCreate    = hasPermission('user:create');
  const canAssign    = hasPermission('user:assign_role');
  const canDeactivate = hasPermission('user:deactivate');

  const [users,       setUsers]       = useState([]);
  const [total,       setTotal]       = useState(0);
  const [page,        setPage]        = useState(1);
  const [search,      setSearch]      = useState('');
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState('');
  const [toast,       setToast]       = useState('');

  const [showCreate,  setShowCreate]  = useState(false);
  const [editUser,    setEditUser]    = useState(null);
  const [detailId,    setDetailId]    = useState(null);
  const [assignUser,  setAssignUser]  = useState(null);
  const [deactUser,   setDeactUser]   = useState(null);
  const [deacting,    setDeacting]    = useState(false);

  const LIMIT = 25;

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const r = await usersApi.getUsers({ page, limit: LIMIT, search: search || undefined });
      setUsers(r.data.data.users);
      setTotal(r.data.data.pagination.total);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load users.');
    } finally { setLoading(false); }
  }, [page, search]);

  useEffect(() => { load(); }, [load]);

  const handleSaved = (user) => {
    setShowCreate(false); setEditUser(null);
    setToast(`User "${user.full_name}" saved.`);
    load();
  };

  const handleRoleAssigned = () => {
    setAssignUser(null);
    setToast('Role assigned successfully.');
    setDetailId(assignUser?.id || null);
    load();
  };

  const handleDeactivate = async () => {
    if (!deactUser) return;
    setDeacting(true);
    try {
      await usersApi.deactivateUser(deactUser.id);
      setToast(`User "${deactUser.full_name}" deactivated.`);
      setDeactUser(null); setDetailId(null);
      load();
    } catch (err) {
      setError(err?.response?.data?.message || 'Deactivation failed.');
      setDeactUser(null);
    } finally { setDeacting(false); }
  };

  const columns = [
    {
      key: 'full_name', label: 'Name',
      render: (row) => (
        <button onClick={() => setDetailId(row.id)}
          style={{ background:'none',border:'none',cursor:'pointer',padding:0,textAlign:'left',
                   color:'var(--color-primary)',fontWeight:600,fontSize:'.9rem' }}>
          {row.full_name}
        </button>
      ),
    },
    { key: 'email',   label: 'Email' },
    { key: 'phone',   label: 'Phone',       render: r => r.phone || '—' },
    { key: 'status',  label: 'Status',
      render: r => <StatusBadge status={r.is_active ? 'active' : 'inactive'} />,
      style: { width: 90 } },
    { key: 'last_login_at', label: 'Last Login', render: r => formatDate(r.last_login_at) },
    {
      key: 'actions', label: '', style: { width: 80, textAlign: 'right' },
      render: (row) => row.id !== me?.id ? (
        <button className="btn-outline-amms" style={{ padding:'3px 10px',fontSize:'.78rem' }}
          onClick={() => setDetailId(row.id)}>View</button>
      ) : <span style={{ fontSize:'.78rem',color:'var(--color-muted)' }}>You</span>,
    },
  ];

  return (
    <div>
      <PageHeader title="User Management" subtitle="Manage system users and their role assignments.">
        {canCreate && (
          <button className="btn-primary-amms" onClick={() => setShowCreate(true)}>
            <HiOutlinePlus size={16} /> New User
          </button>
        )}
      </PageHeader>

      {error && <div className="mb-3"><AlertMessage type="error" message={error} onDismiss={() => setError('')} /></div>}
      {toast && <div className="mb-3"><AlertMessage type="success" message={toast} onDismiss={() => setToast('')} /></div>}

      <div className="amms-card" style={{ padding:'1.25rem' }}>
        <DataTable
          columns={columns} data={users} total={total}
          page={page} limit={LIMIT} loading={loading}
          onPageChange={setPage}
          onSearch={s => { setSearch(s); setPage(1); }}
          searchPlaceholder="Search by name or email…"
          emptyMessage="No users found."
        />
      </div>

      {/* Create */}
      <Modal open={showCreate} title="Create New User" onClose={() => setShowCreate(false)} size="md">
        <UserForm onSaved={handleSaved} onCancel={() => setShowCreate(false)} />
      </Modal>

      {/* Edit */}
      <Modal open={!!editUser} title="Edit User" onClose={() => setEditUser(null)} size="md">
        {editUser && <UserForm initial={editUser} onSaved={handleSaved} onCancel={() => setEditUser(null)} />}
      </Modal>

      {/* Detail */}
      <Modal open={!!detailId} title="User Details" onClose={() => setDetailId(null)} size="md">
        {detailId && (
          <UserDetail
            userId={detailId}
            onEdit={u => { setDetailId(null); setEditUser(u); }}
            onAssignRole={u => { setDetailId(null); setAssignUser(u); }}
            onDeactivate={u => { setDetailId(null); setDeactUser(u); }}
          />
        )}
      </Modal>

      {/* Assign role */}
      <Modal open={!!assignUser} title={`Assign Role — ${assignUser?.full_name || ''}`}
        onClose={() => setAssignUser(null)} size="sm">
        {assignUser && (
          <AssignRoleForm userId={assignUser.id}
            onSaved={handleRoleAssigned}
            onCancel={() => setAssignUser(null)} />
        )}
      </Modal>

      {/* Deactivate confirm */}
      <ConfirmDialog
        open={!!deactUser}
        title="Deactivate User"
        message={`Deactivate "${deactUser?.full_name}"? They will lose all access immediately. This action is recorded in the audit log.`}
        confirmLabel="Deactivate"
        onConfirm={handleDeactivate}
        onCancel={() => setDeactUser(null)}
        loading={deacting}
        variant="danger"
      />
    </div>
  );
}

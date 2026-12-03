/**
 * Settings.jsx — system settings hub. Phase 2: roles & permissions viewer.
 */
import React, { useState, useEffect } from 'react';
import PageHeader from '../../components/common/PageHeader.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import * as rolesApi from '../../api/rolesApi.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function Settings() {
  const { hasPermission } = useAuth();
  const canViewRoles = hasPermission('role:read');

  const [roles,    setRoles]    = useState([]);
  const [perms,    setPerms]    = useState([]);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const [activeTab, setTab]     = useState('roles');
  const [expanded, setExpanded] = useState(null);
  const [rolePerms, setRolePerms] = useState({});

  useEffect(() => {
    if (!canViewRoles) return;
    setLoading(true);
    Promise.all([rolesApi.getRoles(), rolesApi.getAllPermissions()])
      .then(([r1, r2]) => { setRoles(r1.data.data || []); setPerms(r2.data.data || []); })
      .catch(() => setError('Failed to load roles/permissions.'))
      .finally(() => setLoading(false));
  }, [canViewRoles]);

  const toggleRole = async (roleId) => {
    if (expanded === roleId) { setExpanded(null); return; }
    setExpanded(roleId);
    if (!rolePerms[roleId]) {
      try {
        const r = await rolesApi.getRolePermissions(roleId);
        setRolePerms(p => ({ ...p, [roleId]: r.data.data || [] }));
      } catch { setRolePerms(p => ({ ...p, [roleId]: [] })); }
    }
  };

  // Group permissions by module
  const permsByModule = perms.reduce((acc, p) => {
    if (!acc[p.module]) acc[p.module] = [];
    acc[p.module].push(p);
    return acc;
  }, {});

  return (
    <div>
      <PageHeader title="Settings" subtitle="System configuration and reference data." />

      {/* Tab bar */}
      <div style={{ display:'flex',gap:'.25rem',marginBottom:'1.5rem',borderBottom:'2px solid var(--color-border)',paddingBottom:'.25rem' }}>
        {['roles', 'permissions'].map(t => (
          <button key={t} onClick={() => setTab(t)}
            style={{
              background:'none',border:'none',cursor:'pointer',padding:'.5rem 1.1rem',
              fontWeight:700,fontSize:'.88rem',textTransform:'capitalize',
              color: activeTab===t ? 'var(--color-primary)' : 'var(--color-muted)',
              borderBottom: activeTab===t ? '2px solid var(--color-primary)' : '2px solid transparent',
              marginBottom:'-2px',
            }}>
            {t}
          </button>
        ))}
      </div>

      {!canViewRoles && (
        <AlertMessage type="warning" message="You do not have permission to view roles and permissions." />
      )}

      {loading && <LoadingSpinner />}
      {error   && <AlertMessage type="error" message={error} />}

      {/* Roles tab */}
      {!loading && canViewRoles && activeTab === 'roles' && (
        <div className="amms-card" style={{ padding:0, overflow:'hidden' }}>
          <table className="table-amms">
            <thead>
              <tr>
                <th>Role</th>
                <th>Code</th>
                <th style={{ width:120,textAlign:'center' }}>Permissions</th>
                <th style={{ width:80 }}>System</th>
                <th style={{ width:100 }}></th>
              </tr>
            </thead>
            <tbody>
              {roles.map(role => (
                <React.Fragment key={role.id}>
                  <tr>
                    <td>
                      <div style={{ fontWeight:600 }}>{role.name}</div>
                      {role.description && <div style={{ fontSize:'.75rem',color:'var(--color-muted)' }}>{role.description}</div>}
                    </td>
                    <td><code style={{ fontSize:'.8rem',background:'var(--color-primary-50)',padding:'2px 6px',borderRadius:4 }}>{role.code}</code></td>
                    <td style={{ textAlign:'center' }}>{role.permission_count}</td>
                    <td>{role.is_system ? <span className="badge-status active">Yes</span> : '—'}</td>
                    <td>
                      <button className="btn-outline-amms" style={{ padding:'3px 10px',fontSize:'.78rem' }}
                        onClick={() => toggleRole(role.id)}>
                        {expanded === role.id ? 'Hide' : 'View perms'}
                      </button>
                    </td>
                  </tr>
                  {expanded === role.id && (
                    <tr>
                      <td colSpan={5} style={{ background:'var(--color-bg)',padding:'1rem 1.25rem' }}>
                        {rolePerms[role.id] === undefined ? (
                          <span style={{ color:'var(--color-muted)',fontSize:'.83rem' }}>Loading…</span>
                        ) : rolePerms[role.id].length === 0 ? (
                          <span style={{ color:'var(--color-muted)',fontSize:'.83rem' }}>
                            {role.code === 'super_admin' ? 'Super admin bypasses all permission checks.' : 'No explicit permissions assigned.'}
                          </span>
                        ) : (
                          <div style={{ display:'flex',flexWrap:'wrap',gap:'.35rem' }}>
                            {rolePerms[role.id].map(p => (
                              <span key={p.id} style={{
                                fontSize:'.75rem',padding:'2px 10px',borderRadius:'var(--radius-full)',
                                background: p.is_dangerous ? 'var(--color-danger-light)' : 'var(--color-primary-50)',
                                color: p.is_dangerous ? 'var(--color-danger)' : 'var(--color-primary)',
                                fontWeight:600,
                              }}>
                                {p.code}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Permissions tab */}
      {!loading && canViewRoles && activeTab === 'permissions' && (
        <div>
          {Object.entries(permsByModule).map(([module, mperms]) => (
            <div key={module} className="amms-card" style={{ marginBottom:'1rem', padding:'1.25rem' }}>
              <h3 style={{ fontSize:'.95rem',fontWeight:700,color:'var(--color-primary)',textTransform:'capitalize',marginBottom:'.75rem' }}>
                {module} module
              </h3>
              <div style={{ display:'flex',flexWrap:'wrap',gap:'.5rem' }}>
                {mperms.map(p => (
                  <div key={p.id} style={{ background: p.is_dangerous ? 'var(--color-danger-light)' : '#f5f7fa', border:'1px solid var(--color-border)', borderRadius:'var(--radius-md)', padding:'.5rem .9rem', minWidth:200 }}>
                    <div style={{ fontSize:'.82rem',fontWeight:700,color: p.is_dangerous ? 'var(--color-danger)' : 'var(--color-primary)' }}>{p.code}</div>
                    <div style={{ fontSize:'.75rem',color:'var(--color-muted)' }}>{p.name}</div>
                    {p.is_dangerous && <div style={{ fontSize:'.7rem',color:'var(--color-danger)',marginTop:2 }}>⚠ High-privilege</div>}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

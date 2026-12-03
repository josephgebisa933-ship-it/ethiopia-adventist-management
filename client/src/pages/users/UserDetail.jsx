/**
 * UserDetail — shows full user profile with role assignments.
 */
import React, { useEffect, useState } from 'react';
import { HiOutlinePencilSquare, HiOutlineUserPlus, HiOutlineNoSymbol } from 'react-icons/hi2';
import * as usersApi from '../../api/usersApi.js';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import { formatDate } from '../../utils/formatters.js';

export default function UserDetail({ userId, onEdit, onAssignRole, onDeactivate }) {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  const load = () => {
    setLoading(true);
    usersApi.getUser(userId)
      .then(r => setUser(r.data.data))
      .catch(() => setError('Failed to load user.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { if (userId) load(); }, [userId]);

  if (loading) return <LoadingSpinner />;
  if (error)   return <p className="text-danger">{error}</p>;
  if (!user)   return null;

  const initials = user.full_name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div>
      {/* Avatar + name */}
      <div className="d-flex align-items-center gap-3 mb-4">
        <div style={{ width:52,height:52,borderRadius:'50%',background:'var(--color-primary)',color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'1.1rem',fontWeight:700,flexShrink:0 }}>
          {initials}
        </div>
        <div>
          <h3 style={{ margin:0,fontWeight:700,fontSize:'1.1rem' }}>{user.full_name}</h3>
          <span style={{ fontSize:'.82rem',color:'var(--color-muted)' }}>{user.email}</span>
        </div>
      </div>

      <StatusBadge status={user.is_active ? 'active' : 'inactive'} />

      <dl style={{ marginTop:'1.25rem' }}>
        {[
          ['Phone',         user.phone],
          ['Last login',    formatDate(user.last_login_at)],
          ['Created',       formatDate(user.created_at)],
          ['Pass change?',  user.must_change_password ? 'Required' : 'No'],
        ].map(([k, v]) => v ? (
          <div key={k} style={{ display:'flex',justifyContent:'space-between',padding:'.45rem 0',borderBottom:'1px dashed var(--color-border)' }}>
            <dt style={{ fontSize:'.82rem',color:'var(--color-muted)',fontWeight:500 }}>{k}</dt>
            <dd style={{ fontSize:'.88rem',fontWeight:600 }}>{v}</dd>
          </div>
        ) : null)}
      </dl>

      {/* Role assignments */}
      <h4 style={{ fontSize:'.9rem',fontWeight:700,color:'var(--color-primary)',marginTop:'1.5rem',marginBottom:'.75rem' }}>
        Role Assignments ({user.assignments?.length || 0})
      </h4>
      {user.assignments?.length > 0 ? (
        <div style={{ display:'flex',flexDirection:'column',gap:'.4rem' }}>
          {user.assignments.map((a, i) => (
            <div key={i} style={{ display:'flex',alignItems:'center',justifyContent:'space-between',padding:'.5rem .75rem',background:'var(--color-bg)',borderRadius:'var(--radius-md)',border:'1px solid var(--color-border)' }}>
              <span style={{ fontSize:'.82rem',fontWeight:600 }}>{a.org_name}</span>
              <span style={{ fontSize:'.78rem',background:'var(--color-primary-50)',color:'var(--color-primary)',padding:'2px 8px',borderRadius:'var(--radius-full)',fontWeight:600 }}>
                {a.role_name}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p style={{ fontSize:'.85rem',color:'var(--color-muted)' }}>No roles assigned yet.</p>
      )}

      {/* Actions */}
      <div className="d-flex gap-2 mt-4 flex-wrap">
        <button className="btn-primary-amms" onClick={() => onEdit(user)}>
          <HiOutlinePencilSquare size={16} /> Edit
        </button>
        <button className="btn-outline-amms" onClick={() => onAssignRole(user)}>
          <HiOutlineUserPlus size={16} /> Assign Role
        </button>
        {user.is_active && (
          <button className="btn-outline-amms" onClick={() => onDeactivate(user)}
            style={{ color:'var(--color-danger)',borderColor:'var(--color-danger)' }}>
            <HiOutlineNoSymbol size={16} /> Deactivate
          </button>
        )}
      </div>
    </div>
  );
}

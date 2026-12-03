/**
 * OrganizationDetail — side panel showing org details + children.
 */
import React, { useEffect, useState } from 'react';
import { HiBuildingOffice2, HiOutlinePencilSquare, HiOutlineArchiveBox } from 'react-icons/hi2';
import * as orgsApi from '../../api/organizationsApi.js';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import { formatDate } from '../../utils/formatters.js';

export default function OrganizationDetail({ orgId, onEdit, onArchive, onClose }) {
  const [org,     setOrg]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  useEffect(() => {
    if (!orgId) return;
    setLoading(true);
    orgsApi.getOrganization(orgId)
      .then(r => setOrg(r.data.data))
      .catch(() => setError('Failed to load organization.'))
      .finally(() => setLoading(false));
  }, [orgId]);

  if (loading) return <LoadingSpinner />;
  if (error)   return <p className="text-danger">{error}</p>;
  if (!org)    return null;

  return (
    <div>
      {/* Header */}
      <div className="d-flex align-items-center gap-3 mb-4">
        <div style={{ width:48,height:48,borderRadius:'var(--radius-md)',background:'var(--color-primary-50)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0 }}>
          <HiBuildingOffice2 size={24} style={{ color: 'var(--color-primary)' }} />
        </div>
        <div>
          <h3 style={{ margin:0,fontSize:'1.1rem',fontWeight:700 }}>{org.name}</h3>
          <span style={{ fontSize:'.8rem',color:'var(--color-muted)' }}>{org.org_type_name}</span>
          {org.code && <span style={{ marginLeft:8,fontSize:'.75rem',background:'var(--color-primary-50)',color:'var(--color-primary)',padding:'2px 8px',borderRadius:'var(--radius-full)',fontWeight:600 }}>{org.code}</span>}
        </div>
      </div>

      <StatusBadge status={org.status} />

      {/* Details */}
      <dl style={{ marginTop:'1.25rem' }}>
        {[
          ['Type',        org.org_type_name],
          ['Parent',      org.parent_name || '— (Root)'],
          ['Region',      org.region],
          ['City',        org.city],
          ['Address',     org.address_line],
          ['Phone',       org.phone],
          ['Email',       org.email],
          ['Website',     org.website],
          ['Reg. Date',   formatDate(org.registration_date)],
          ['Administrator', org.admin_name || '— Not assigned'],
          ['Created',     formatDate(org.created_at)],
        ].map(([k, v]) => v ? (
          <div key={k} style={{ display:'flex',justifyContent:'space-between',padding:'.45rem 0',borderBottom:'1px dashed var(--color-border)' }}>
            <dt style={{ fontSize:'.82rem',color:'var(--color-muted)',fontWeight:500 }}>{k}</dt>
            <dd style={{ fontSize:'.88rem',fontWeight:600,textAlign:'right',marginLeft:'1rem',wordBreak:'break-all' }}>{v}</dd>
          </div>
        ) : null)}
      </dl>

      {/* Sub-organizations */}
      {org.children?.length > 0 && (
        <div style={{ marginTop:'1.5rem' }}>
          <h4 style={{ fontSize:'.9rem',fontWeight:700,color:'var(--color-primary)',marginBottom:'.75rem' }}>
            Sub-organizations ({org.children.length})
          </h4>
          <div style={{ display:'flex',flexDirection:'column',gap:'.4rem' }}>
            {org.children.map(c => (
              <div key={c.id} style={{ display:'flex',alignItems:'center',justifyContent:'space-between',padding:'.5rem .75rem',background:'var(--color-bg)',borderRadius:'var(--radius-md)',border:'1px solid var(--color-border)' }}>
                <span style={{ fontSize:'.85rem',fontWeight:500 }}>{c.name}</span>
                <div style={{ display:'flex',alignItems:'center',gap:'.5rem' }}>
                  <span style={{ fontSize:'.72rem',color:'var(--color-muted)' }}>{c.org_type_name}</span>
                  <StatusBadge status={c.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="d-flex gap-2 mt-4">
        <button className="btn-primary-amms" onClick={() => onEdit(org)}>
          <HiOutlinePencilSquare size={16} /> Edit
        </button>
        {org.status !== 'archived' && (
          <button className="btn-outline-amms" onClick={() => onArchive(org)}
            style={{ color:'var(--color-danger)',borderColor:'var(--color-danger)' }}>
            <HiOutlineArchiveBox size={16} /> Archive
          </button>
        )}
      </div>
    </div>
  );
}

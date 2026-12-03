/**
 * MemberDetail — full member profile with membership history.
 * Actions: approve (pending), edit, change status, request transfer.
 */
import React, { useEffect, useState } from 'react';
import { HiOutlinePencilSquare, HiOutlineCheckCircle, HiOutlineArrowPath, HiOutlineExclamationTriangle } from 'react-icons/hi2';
import * as membersApi from '../../api/membersApi.js';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import { formatDate, formatDateTime } from '../../utils/formatters.js';

const DetailRow = ({ k, v }) => v ? (
  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '.4rem 0', borderBottom: '1px dashed var(--color-border)', gap: '1rem' }}>
    <dt style={{ fontSize: '.8rem', color: 'var(--color-muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>{k}</dt>
    <dd style={{ fontSize: '.86rem', fontWeight: 600, textAlign: 'right' }}>{v}</dd>
  </div>
) : null;

export default function MemberDetail({
  memberId,
  permissions,
  onEdit, onApprove, onStatusChange, onTransfer,
}) {
  const [member,  setMember]  = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  const load = () => {
    setLoading(true);
    membersApi.getMember(memberId)
      .then(r => setMember(r.data.data))
      .catch(() => setError('Failed to load member.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { if (memberId) load(); }, [memberId]);
  useEffect(() => { if (member) load(); /* keep fresh after actions */ }, [member?.status]);

  if (loading && !member) return <LoadingSpinner />;
  if (error)   return <p className="text-danger">{error}</p>;
  if (!member) return null;

  const fullName = [member.first_name, member.middle_name, member.last_name].filter(Boolean).join(' ');
  const initials = fullName.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const can = (p) => permissions?.includes(p);

  return (
    <div>
      {/* Header */}
      <div className="d-flex align-items-center gap-3 mb-3">
        <div style={{ width:52,height:52,borderRadius:'50%',background:'var(--color-primary)',color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'1.1rem',fontWeight:700,flexShrink:0 }}>
          {initials}
        </div>
        <div className="flex-grow-1">
          <h3 style={{ margin:0,fontWeight:700,fontSize:'1.1rem' }}>{fullName}</h3>
          <span style={{ fontSize:'.8rem',color:'var(--color-muted)' }}>
            {member.membership_number} · {member.church_name}
          </span>
        </div>
        <StatusBadge status={member.status} />
      </div>

      {/* Membership */}
      <h5 className="member-detail-section">Membership</h5>
      <dl style={{ margin: 0 }}>
        <DetailRow k="Status"         v={member.status?.replace(/_/g, ' ')} />
        <DetailRow k="Type"           v={member.membership_type?.replace(/_/g, ' ')} />
        <DetailRow k="Baptism"        v={member.baptism_date ? `${formatDate(member.baptism_date)}${member.baptism_place ? ` — ${member.baptism_place}` : ''}` : null} />
        <DetailRow k="Admission"      v={formatDate(member.admission_date)} />
        <DetailRow k="Approved by"    v={member.approved_by_name ? `${member.approved_by_name} (${formatDate(member.approved_at)})` : null} />
        <DetailRow k="Registered"     v={formatDate(member.created_at)} />
      </dl>

      {/* Person */}
      <h5 className="member-detail-section">Person Details</h5>
      <dl style={{ margin: 0 }}>
        <DetailRow k="Gender"    v={member.gender} />
        <DetailRow k="Born"      v={formatDate(member.date_of_birth)} />
        <DetailRow k="Birthplace" v={member.place_of_birth} />
        <DetailRow k="National ID" v={member.national_id} />
        <DetailRow k="Phone"     v={member.phone_primary} />
        <DetailRow k="Email"     v={member.email} />
        <DetailRow k="Address"   v={[member.address_line, member.city, member.region].filter(Boolean).join(', ')} />
      </dl>

      {member.notes && (
        <>
          <h5 className="member-detail-section">Notes</h5>
          <p style={{ fontSize:'.85rem', background:'var(--color-bg)', padding:'.6rem .8rem', borderRadius:'var(--radius-md)' }}>{member.notes}</p>
        </>
      )}

      {/* History */}
      <h5 className="member-detail-section">Membership History ({member.history?.length || 0})</h5>
      {member.history?.length > 0 ? (
        <div style={{ display:'flex', flexDirection:'column', gap:'.35rem', maxHeight: 240, overflowY: 'auto', paddingRight: 4 }}>
          {member.history.map(h => (
            <div key={h.id} style={{ display:'flex', alignItems:'center', gap:'.6rem', padding:'.45rem .7rem', background:'var(--color-bg)', borderRadius:'var(--radius-md)', border:'1px solid var(--color-border)' }}>
              <span style={{ fontSize:'.72rem', fontWeight:700, textTransform:'uppercase', color:'var(--color-primary)', minWidth: 108 }}>
                {h.event_type?.replace(/_/g, ' ')}
              </span>
              <span style={{ fontSize:'.75rem', color:'var(--color-muted)', minWidth: 100 }}>
                {formatDate(h.event_date)}
              </span>
              <span style={{ fontSize:'.78rem', flex:1 }}>
                {h.from_org_name && `${h.from_org_name} → `}
                {h.to_org_name || ''}
                {h.to_status ? ` [${h.to_status.replace(/_/g,' ')}]` : ''}
                {h.note ? ` — ${h.note}` : ''}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p style={{ fontSize:'.85rem', color:'var(--color-muted)' }}>No recorded history yet.</p>
      )}

      {/* Actions */}
      <div className="d-flex gap-2 mt-4 flex-wrap">
        {can('member:update') && (
          <button className="btn-primary-amms" onClick={() => onEdit(member)}>
            <HiOutlinePencilSquare size={16} /> Edit
          </button>
        )}
        {can('member:approve') && member.status === 'pending_approval' && (
          <button className="btn-primary-amms" onClick={() => onApprove(member)}
            style={{ background:'var(--color-success, #2e7d32)' }}>
            <HiOutlineCheckCircle size={16} /> Approve
          </button>
        )}
        {can('member:status') && !['deceased', 'transferred_out'].includes(member.status) && (
          <button className="btn-outline-amms" onClick={() => onStatusChange(member)}>
            <HiOutlineExclamationTriangle size={16} /> Change Status
          </button>
        )}
        {can('member:transfer') && member.status === 'active' && (
          <button className="btn-outline-amms" onClick={() => onTransfer(member)}>
            <HiOutlineArrowPath size={16} /> Request Transfer
          </button>
        )}
      </div>

      <style>{`
        .member-detail-section {
          font-size: .78rem; font-weight: 700; text-transform: uppercase;
          letter-spacing: .06em; color: var(--color-primary);
          margin: 1.25rem 0 .5rem; padding-bottom: .35rem;
          border-bottom: 1px solid var(--color-border);
        }
      `}</style>
    </div>
  );
}

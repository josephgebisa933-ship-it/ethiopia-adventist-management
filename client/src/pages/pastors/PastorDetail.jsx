/**
 * PastorDetail — full pastor profile with employments and history.
 * Actions: edit, create employment, end an active employment.
 */
import React, { useEffect, useState } from 'react';
import { HiOutlinePencilSquare, HiOutlineBriefcase, HiOutlineStopCircle } from 'react-icons/hi2';
import * as pastorsApi from '../../api/pastorsApi.js';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.jsx';
import { formatDate } from '../../utils/formatters.js';

const DetailRow = ({ k, v }) => v ? (
  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '.4rem 0', borderBottom: '1px dashed var(--color-border)', gap: '1rem' }}>
    <dt style={{ fontSize: '.8rem', color: 'var(--color-muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>{k}</dt>
    <dd style={{ fontSize: '.86rem', fontWeight: 600, textAlign: 'right' }}>{v}</dd>
  </div>
) : null;

export default function PastorDetail({
  pastorId, permissions,
  onEdit, onEmploy, onEndEmployment,
}) {
  const [pastor,  setPastor]  = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');

  const load = () => {
    setLoading(true);
    pastorsApi.getPastor(pastorId)
      .then(r => setPastor(r.data.data))
      .catch(() => setError('Failed to load pastor.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { if (pastorId) load(); }, [pastorId]);

  if (loading && !pastor) return <LoadingSpinner />;
  if (error)   return <p className="text-danger">{error}</p>;
  if (!pastor) return null;

  const fullName = [pastor.first_name, pastor.middle_name, pastor.last_name].filter(Boolean).join(' ');
  const initials = fullName.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const can = (p) => permissions?.includes(p);
  const activeEmployment = pastor.employments?.find(e => e.status === 'active');

  return (
    <div>
      <div className="d-flex align-items-center gap-3 mb-3">
        <div style={{ width:52,height:52,borderRadius:'50%',background:'var(--color-primary)',color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'1.1rem',fontWeight:700,flexShrink:0 }}>
          {initials}
        </div>
        <div className="flex-grow-1">
          <h3 style={{ margin:0,fontWeight:700,fontSize:'1.1rem' }}>{fullName}</h3>
          <span style={{ fontSize:'.8rem',color:'var(--color-muted)' }}>
            {pastor.ordination_status?.[0].toUpperCase() + pastor.ordination_status?.slice(1)} Pastor
            {activeEmployment ? ` · ${activeEmployment.org_name}` : ' · Not currently employed'}
          </span>
        </div>
        <StatusBadge status={pastor.status} />
      </div>

      <h5 className="pastor-detail-section">Ministerial Profile</h5>
      <dl style={{ margin: 0 }}>
        <DetailRow k="Ordination"        v={pastor.ordination_status !== 'none' ? `${pastor.ordination_status}${pastor.ordination_date ? ` — ${formatDate(pastor.ordination_date)}` : ''}` : 'Lay (not ordained)'} />
        <DetailRow k="Ordaining conference" v={pastor.conference_name} />
        <DetailRow k="Education"         v={pastor.education_level && pastor.education_level !== 'none' ? pastor.education_level.replace(/_/g, ' ') : null} />
        <DetailRow k="Seminary"          v={pastor.seminary} />
        <DetailRow k="Languages"         v={pastor.languages} />
        <DetailRow k="Years of ministry" v={pastor.years_ministry} />
        <DetailRow k="Marital status"    v={pastor.marital_status} />
        <DetailRow k="Spouse"            v={pastor.spouse_name} />
      </dl>

      <h5 className="pastor-detail-section">Person Details</h5>
      <dl style={{ margin: 0 }}>
        <DetailRow k="Gender" v={pastor.gender} />
        <DetailRow k="Born"   v={formatDate(pastor.date_of_birth)} />
        <DetailRow k="Phone"  v={pastor.phone_primary} />
        <DetailRow k="Email"  v={pastor.email} />
        <DetailRow k="Address" v={[pastor.city, pastor.region].filter(Boolean).join(', ')} />
      </dl>

      <h5 className="pastor-detail-section">Employments ({pastor.employments?.length || 0})</h5>
      {pastor.employments?.length > 0 ? (
        <div style={{ display:'flex', flexDirection:'column', gap:'.4rem' }}>
          {pastor.employments.map(e => (
            <div key={e.id} style={{ display:'flex', alignItems:'center', gap:'.75rem', padding:'.5rem .75rem', background:'var(--color-bg)', borderRadius:'var(--radius-md)', border:'1px solid var(--color-border)' }}>
              <StatusBadge status={e.status} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize:'.84rem', fontWeight:600 }}>{e.position}</div>
                <div style={{ fontSize:'.74rem', color:'var(--color-muted)' }}>
                  {e.org_name} · {formatDate(e.start_date)} — {e.end_date ? formatDate(e.end_date) : 'present'}
                  {e.employment_type ? ` · ${e.employment_type.replace('_', ' ')}` : ''}
                </div>
                {e.end_reason && <div style={{ fontSize:'.72rem', color:'var(--color-muted)' }}>Reason: {e.end_reason}</div>}
              </div>
              {e.status === 'active' && can('pastor:employ') && (
                <button className="btn-outline-amms" style={{ padding:'3px 10px', fontSize:'.75rem', color:'var(--color-danger)', borderColor:'var(--color-danger)' }}
                  onClick={() => onEndEmployment({ ...e, pastor_id: pastor.id, pastor_name: fullName })}>
                  End
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p style={{ fontSize:'.85rem', color:'var(--color-muted)' }}>No employment records.</p>
      )}

      <h5 className="pastor-detail-section">History ({pastor.history?.length || 0})</h5>
      {pastor.history?.length > 0 ? (
        <div style={{ display:'flex', flexDirection:'column', gap:'.35rem', maxHeight: 220, overflowY: 'auto', paddingRight: 4 }}>
          {pastor.history.map(h => (
            <div key={h.id} style={{ display:'flex', alignItems:'center', gap:'.6rem', padding:'.4rem .7rem', background:'var(--color-bg)', borderRadius:'var(--radius-md)', border:'1px solid var(--color-border)' }}>
              <span style={{ fontSize:'.72rem', fontWeight:700, textTransform:'uppercase', color:'var(--color-primary)', minWidth: 98 }}>
                {h.event_type?.replace(/_/g, ' ')}
              </span>
              <span style={{ fontSize:'.75rem', color:'var(--color-muted)', minWidth: 92 }}>{formatDate(h.event_date)}</span>
              <span style={{ fontSize:'.78rem', flex:1 }}>
                {h.to_org_name || ''}
                {h.note ? ` — ${h.note}` : ''}
                {h.performed_by_name ? ` (by ${h.performed_by_name})` : ''}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p style={{ fontSize:'.85rem', color:'var(--color-muted)' }}>No recorded history.</p>
      )}

      <div className="d-flex gap-2 mt-4 flex-wrap">
        {can('pastor:update') && (
          <button className="btn-primary-amms" onClick={() => onEdit(pastor)}>
            <HiOutlinePencilSquare size={16} /> Edit
          </button>
        )}
        {can('pastor:employ') && !activeEmployment && pastor.status !== 'retired' && (
          <button className="btn-primary-amms" onClick={() => onEmploy(pastor)}>
            <HiOutlineBriefcase size={16} /> Employ
          </button>
        )}
        {can('pastor:employ') && activeEmployment && (
          <button className="btn-outline-amms" onClick={() => onEndEmployment({ ...activeEmployment, pastor_id: pastor.id, pastor_name: fullName })}>
            <HiOutlineStopCircle size={16} /> End Employment
          </button>
        )}
      </div>

      <style>{`
        .pastor-detail-section {
          font-size: .78rem; font-weight: 700; text-transform: uppercase;
          letter-spacing: .06em; color: var(--color-primary);
          margin: 1.25rem 0 .5rem; padding-bottom: .35rem;
          border-bottom: 1px solid var(--color-border);
        }
      `}</style>
    </div>
  );
}

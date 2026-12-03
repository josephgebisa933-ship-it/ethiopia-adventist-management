import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate } from '../../utils/formatters.js';
import PageHeader from '../../components/common/PageHeader.jsx';
import AlertMessage from '../../components/common/AlertMessage.jsx';
import { getMemberStats } from '../../api/membersApi.js';
import '../../styles/dashboard.css';

export default function Dashboard() {
  const { user, hasRole, hasPermission } = useAuth();
  const [memberStats, setMemberStats] = useState(null);

  const canSeeMembers = hasPermission('member:read');

  useEffect(() => {
    if (!canSeeMembers) return;
    getMemberStats()
      .then(r => setMemberStats(r.data.data))
      .catch(() => {});
  }, [canSeeMembers]);

  if (!user) return null;

  const roleLabel = (user.roles?.[0] || 'user').replace(/_/g, ' ');
  const isAdmin = hasRole('super_admin') || hasRole('union_admin') || hasRole('field_admin');

  return (
    <div className="dashboard-page">
      <PageHeader
        title={`Welcome, ${user.full_name.split(' ')[0]}`}
        subtitle="System overview — Phase 8 (Finance)"
      />

      {/* Must-change-password banner */}
      {user.must_change_password && (
        <div style={{ marginBottom: '1.25rem' }}>
          <AlertMessage
            type="warning"
            message="Your account is using a temporary password. Please change it from the Security section below."
          />
        </div>
      )}

      {/* Status cards */}
      <div className="dash-grid">
        <div className="dash-card">
          <div className="dash-card-icon bg-blue">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
          </div>
          <div className="dash-card-body">
            <div className="dash-card-label">Organization</div>
            <div className="dash-card-value">{isAdmin ? 'Administrator scope' : 'Member scope'}</div>
            <div className="dash-card-sub">
              {user.orgIds?.length || 0} assigned {user.orgIds?.length === 1 ? 'unit' : 'units'}
            </div>
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-icon bg-gold">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21v-1a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v1" />
            </svg>
          </div>
          <div className="dash-card-body">
            <div className="dash-card-label">Access Level</div>
            <div className="dash-card-value" style={{ textTransform: 'capitalize' }}>{roleLabel}</div>
            <div className="dash-card-sub">
              {user.permissions?.length ?? 0} granted permission{user.permissions?.length === 1 ? '' : 's'}
            </div>
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-icon bg-green">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" />
            </svg>
          </div>
          <div className="dash-card-body">
            <div className="dash-card-label">Account Status</div>
            <div className="dash-card-value">
              <span className="badge-status active">Active</span>
            </div>
            <div className="dash-card-sub">Signed in as {user.email}</div>
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-icon bg-purple">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
          <div className="dash-card-body">
            <div className="dash-card-label">Build Phase</div>
            <div className="dash-card-value">Phase 8</div>
            <div className="dash-card-sub">Finance, Attendance &amp; Events</div>
          </div>
        </div>
      </div>

      {/* Membership stats */}
      {memberStats && (
        <div className="amms-card" style={{ marginBottom: '1.25rem' }}>
          <h3 className="card-title">Membership at a Glance</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '.75rem' }}>
            {[
              ['Total Records', Number(memberStats.total) || 0],
              ['Active',        Number(memberStats.active) || 0],
              ['Pending',       Number(memberStats.pending) || 0],
              ['Transferred',   Number(memberStats.transferred) || 0],
              ['Deceased',      Number(memberStats.deceased) || 0],
              ['Active ♂ / ♀',  `${Number(memberStats.male) || 0} / ${Number(memberStats.female) || 0}`],
            ].map(([label, value]) => (
              <div key={label} style={{ padding: '.75rem .9rem', background: 'var(--color-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                <div style={{ fontSize: '1.3rem', fontWeight: 800 }}>{value}</div>
                <div style={{ fontSize: '.72rem', fontWeight: 600, color: 'var(--color-muted)', textTransform: 'uppercase', letterSpacing: '.04em' }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Account details + module roadmap */}
      <div className="dash-two-col">
        <div className="amms-card">
          <h3 className="card-title">Your Account</h3>
          <dl className="detail-list">
            <div><dt>Full name</dt><dd>{user.full_name}</dd></div>
            <div><dt>Email</dt><dd>{user.email}</dd></div>
            <div><dt>Phone</dt><dd>{user.phone || '—'}</dd></div>
            <div><dt>Role</dt><dd style={{ textTransform: 'capitalize' }}>{roleLabel}</dd></div>
            <div><dt>Assigned orgs</dt><dd>{user.orgIds?.length || 0}</dd></div>
            <div><dt>Password change required</dt><dd>{user.must_change_password ? 'Yes' : 'No'}</dd></div>
          </dl>
        </div>

        <div className="amms-card">
          <h3 className="card-title">Development Roadmap</h3>
          <ul className="phase-list">
            <li className="done">Phase 1 — Project structure, database, backend, authentication</li>
            <li className="done">Phase 2 — Organizational hierarchy &amp; user permissions</li>
            <li className="done">Phase 3 — Membership management</li>
            <li className="done">Phase 4 — Pastor recruitment & employment</li>
            <li>Phase 5 — Pastor transfer & reassignment</li>
            <li>Phase 6 — Church & ministry management</li>
            <li>Phase 7 — Baptism & membership transfers</li>
            <li className="done">Phase 8 — Finance, attendance & events</li>
            <li>Phase 9 — Committee approvals & documents</li>
            <li>Phase 10 — Reports, notifications & dashboards</li>
            <li>Phase 11 — Offline PWA & synchronization</li>
            <li>Phase 12 — Security testing & deployment</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

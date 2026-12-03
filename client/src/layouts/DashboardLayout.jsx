/**
 * DashboardLayout.jsx — App shell: fixed sidebar, topbar, main content area.
 * Responsive: sidebar collapses to hamburger on mobile.
 */
import React, { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  HiOutlineHome,
  HiOutlineBuildingOffice2,
  HiOutlineUsers,
  HiOutlineUserGroup,
  HiOutlineArrowsRightLeft,
  HiOutlineBriefcase,
  HiOutlineClipboardDocumentList,
  HiOutlineCurrencyDollar,
  HiOutlineChartBar,
  HiOutlineCog6Tooth,
  HiArrowRightOnRectangle,
  HiBars3,
  HiXMark,
} from 'react-icons/hi2';
import { useAuth } from '../context/AuthContext.jsx';

const NAV_ITEMS = [
  { to: '/dashboard',      icon: HiOutlineHome,             label: 'Dashboard',     phase: 1 },
  { to: '/organizations',  icon: HiOutlineBuildingOffice2,  label: 'Organizations', phase: 2 },
  { to: '/admin/users',    icon: HiOutlineUsers,            label: 'Users',         phase: 2 },
  { to: '/members',        icon: HiOutlineUserGroup,        label: 'Members',       phase: 3 },
  { to: '/members/transfers', icon: HiOutlineArrowsRightLeft, label: 'Transfers',  phase: 3 },
  { to: '/pastors',            icon: HiOutlineBriefcase,         label: 'Pastors',       phase: 4 },
  { to: '/pastors/recruitment', icon: HiOutlineClipboardDocumentList, label: 'Recruitment', phase: 4 },
  { to: '/finance',        icon: HiOutlineCurrencyDollar,   label: 'Finance',       phase: 8 },
  { to: '/reports',        icon: HiOutlineChartBar,         label: 'Reports',       phase: 10 },
  { to: '/admin/settings', icon: HiOutlineCog6Tooth,        label: 'Settings',      phase: 2 },
];

export default function DashboardLayout() {
  const { user, logout, isAuthenticated } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate    = useNavigate();
  const location    = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const currentPhase = 8; // bumped each phase

  // The most specific matching nav item wins (e.g. /members/transfers beats /members)
  const activeTo = NAV_ITEMS
    .filter(({ to }) => location.pathname === to || location.pathname.startsWith(to + '/'))
    .sort((a, b) => b.to.length - a.to.length)[0]?.to;

  return (
    <div className="amms-shell">
      {/* ── Mobile overlay ── */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay show"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ── Sidebar ── */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">A</div>
          <div>
            <div className="brand-name">AMMS</div>
            <div className="brand-sub">Adventist Ministry Management</div>
          </div>
          <button
            className="sidebar-close d-md-none"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <HiXMark />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ to, icon: Icon, label, phase }) => {
            const disabled = phase > currentPhase;
            const active   = activeTo === to;
            return (
              <button
                key={to}
                className={`nav-item ${active ? 'active' : ''}`}
                disabled={disabled}
                onClick={() => {
                  if (!disabled) {
                    navigate(to);
                    setSidebarOpen(false);
                  }
                }}
                title={disabled ? `Coming in Phase ${phase}` : label}
              >
                <Icon size={20} />
                <span className="nav-label">{label}</span>
                {disabled && <span className="nav-soon">Soon</span>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button className="nav-item" onClick={handleLogout}>
            <HiArrowRightOnRectangle size={20} />
            <span className="nav-label">Log out</span>
          </button>
        </div>
      </aside>

      {/* ── Main area ── */}
      <div className="main-area">
        <header className="topbar">
          <button
            className="hamburger d-md-none"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <HiBars3 size={22} />
          </button>

          <div className="topbar-title">
            Adventist Ministry Management System — Ethiopia
          </div>

          {user && (
            <div className="topbar-user">
              <div className="user-chip">
                <div className="user-avatar">
                  {user.full_name?.split(' ').map((w) => w[0]).slice(0, 2).join('')}
                </div>
                <div className="user-meta">
                  <div className="user-name">{user.full_name}</div>
                  <div className="user-role">
                    {(user.roles?.[0] || 'user').replace(/_/g, ' ')}
                  </div>
                </div>
              </div>
            </div>
          )}
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

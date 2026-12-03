import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

import AppRoutes    from './routes/AppRoutes.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';

// Auth pages
import Login          from './pages/auth/Login.jsx';
import ForgotPassword from './pages/auth/ForgotPassword.jsx';
import ResetPassword  from './pages/auth/ResetPassword.jsx';
import ChangePassword from './pages/auth/ChangePassword.jsx';

// Phase 1
import Dashboard      from './pages/dashboard/Dashboard.jsx';

// Phase 2
import Organizations  from './pages/organizations/Organizations.jsx';
import Users          from './pages/users/Users.jsx';
import Settings       from './pages/settings/Settings.jsx';

// Phase 3
import Members        from './pages/members/Members.jsx';
import Transfers      from './pages/members/Transfers.jsx';

// Phase 4
import Pastors        from './pages/pastors/Pastors.jsx';
import Recruitment    from './pages/pastors/Recruitment.jsx';

// Phase 8
import Finance        from './pages/finance/Finance.jsx';
import Budgets        from './pages/finance/Budgets.jsx';

export default function App() {
  return (
    <Routes>
      {/* ── Public routes ── */}
      <Route path="/login"           element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password"  element={<ResetPassword />} />
      <Route path="/change-password" element={<ChangePassword />} />

      {/* ── Protected routes (require authentication) ── */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppRoutes />}>
          {/* Phase 1 */}
          <Route path="/dashboard"       element={<Dashboard />} />

          {/* Phase 2 */}
          <Route path="/organizations"   element={<Organizations />} />
          <Route path="/admin/users"     element={<Users />} />
          <Route path="/admin/settings"  element={<Settings />} />

          {/* Phase 3 — Membership */}
          <Route path="/members"          element={<Members />} />
          <Route path="/members/transfers" element={<Transfers />} />

          {/* Phase 4 — Pastors */}
          <Route path="/pastors"            element={<Pastors />} />
          <Route path="/pastors/recruitment" element={<Recruitment />} />

          {/* Phase 8 — Finance */}
          <Route path="/finance"        element={<Finance />} />
          <Route path="/finance/budgets" element={<Budgets />} />

          {/* Future phases mount here */}
        </Route>
      </Route>

      <Route path="/"  element={<Navigate to="/dashboard" replace />} />
      <Route path="*"  element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

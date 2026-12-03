/**
 * AppRoutes.jsx — Wraps the DashboardLayout around all protected routes.
 * As new modules are added in later phases, their routes are registered here.
 */
import React from 'react';
import { Outlet } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout.jsx';

export const paths = {
  dashboard:    '/dashboard',
  organizations: '/organizations',
  members:       '/members',
  pastors:       '/pastors',
  finance:       '/finance',
  reports:       '/reports',
  users:         '/admin/users',
  settings:      '/admin/settings',
};

export default function AppRoutes() {
  return (
    <DashboardLayout>
      <Outlet />
    </DashboardLayout>
  );
}

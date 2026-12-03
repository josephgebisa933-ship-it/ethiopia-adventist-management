-- ==============================================================
-- Seed 02: Base permissions
-- Run AFTER 01_roles.sql
-- ==============================================================
-- Phase 1 permissions: auth, users, orgs, roles, audit
-- Later phases append their own permission sets.

INSERT INTO permissions (code, name, module, is_dangerous) VALUES
  -- Users
  ('user:read',       'View users',                    'user',  FALSE),
  ('user:create',     'Create users',                  'user',  TRUE),
  ('user:update',     'Update users',                  'user',  TRUE),
  ('user:deactivate', 'Deactivate users (soft)',       'user',  TRUE),
  ('user:assign_role','Assign roles to users',         'user',  TRUE),
  -- Organizations
  ('org:read',        'View organizations',            'org',   FALSE),
  ('org:create',      'Create organizations',          'org',   TRUE),
  ('org:update',      'Update organizations',          'org',   TRUE),
  ('org:deactivate',  'Deactivate organizations',      'org',   TRUE),
  -- Roles & permissions
  ('role:read',       'View roles and permissions',    'role',  FALSE),
  ('role:manage',     'Create/update roles and grants','role', TRUE),
  -- Audit
  ('audit:read',      'View audit logs',               'audit', TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name);

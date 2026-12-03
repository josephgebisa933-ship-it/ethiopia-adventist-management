-- ==============================================================
-- Seed 05: Bootstrap super-admin user + root organization
-- Run AFTER 03_role_permissions.sql and 04_org_types.sql
--
-- Default password: Amms@2024!
-- (bcrypt hash, cost 12 — change password immediately after first login)
-- ==============================================================

-- 1. Root organization (a placeholder Union to attach the super-admin to)
--    NOTE: The two real unions (Eastern/Western Ethiopia Union Mission)
--    should be created by authorized administrators in Phase 2.
INSERT INTO organizations (id, org_type_id, name, status, registration_date)
VALUES (
  '00000000-0000-4000-8000-000000000001',
  (SELECT id FROM org_types WHERE code = 'union'),
  'Adventist Church in Ethiopia (Root)',
  'active',
  UTC_DATE()
) ON DUPLICATE KEY UPDATE name = VALUES(name);

-- 2. Super-admin user
INSERT INTO users (id, email, password_hash, full_name, is_active, must_change_password)
VALUES (
  '00000000-0000-4000-8000-000000000101',
  'superadmin@amms.et',
  '$2a$12$kz/TD6boHGId6.N5lNyNoej8KKvBDGLuirMGmzG6gPmuE4ySSitS.',
  'System Super Administrator',
  TRUE,
  TRUE
) ON DUPLICATE KEY UPDATE full_name = VALUES(full_name);

-- 3. Bind super-admin role to the root organization
INSERT IGNORE INTO user_org_roles (id, user_id, org_id, role_id)
SELECT
  UUID(),
  '00000000-0000-4000-8000-000000000101',
  '00000000-0000-4000-8000-000000000001',
  r.id
FROM roles r WHERE r.code = 'super_admin';

-- ==============================================================
-- Seed 03: Role ↔ Permission assignments
-- Run AFTER 02_permissions.sql
-- super_admin is intentionally NOT listed — it bypasses all checks in code.
-- ==============================================================

-- union_admin
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'union_admin'
  AND p.code IN ('user:read','user:create','user:update','user:assign_role',
                 'org:read','org:create','org:update',
                 'role:read','audit:read');

-- field_admin
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'field_admin'
  AND p.code IN ('user:read','org:read','org:create','org:update','role:read');

-- district_admin
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'district_admin'
  AND p.code IN ('org:read','role:read');

-- church_admin
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'church_admin'
  AND p.code IN ('org:read');

-- pastor
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'pastor'
  AND p.code IN ('org:read');

-- membership_clerk
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'membership_clerk'
  AND p.code IN ('org:read');

-- treasurer
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'treasurer'
  AND p.code IN ('org:read');

-- ministry_leader
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'ministry_leader'
  AND p.code IN ('org:read');

-- auditor
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'auditor'
  AND p.code IN ('org:read','role:read','audit:read');

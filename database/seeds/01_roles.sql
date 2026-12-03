-- ==============================================================
-- Seed 01: Base roles
-- Run AFTER schema.sql
-- ==============================================================

INSERT INTO roles (code, name, description, is_system) VALUES
  ('super_admin',     'System Super Administrator', 'Full system access. Bypasses permission checks.', TRUE),
  ('union_admin',     'Union Administrator',        'Union-level administration (Eastern/Western Ethiopia Union Mission).', FALSE),
  ('field_admin',     'Field/Mission Administrator','Field or Mission level administration.', FALSE),
  ('district_admin',  'District Administrator',     'District-level administration.', FALSE),
  ('church_admin',   'Local Church Administrator', 'Local church-level administration.', FALSE),
  ('pastor',          'Pastor',                     'Pastoral duties — view and record within own scope.', FALSE),
  ('membership_clerk','Membership Clerk',           'Registers and maintains member records.', FALSE),
  ('treasurer',       'Treasurer',                  'Financial recording and reporting within scope.', FALSE),
  ('ministry_leader', 'Ministry Leader',             'Leads a ministry within a church or district.', FALSE),
  ('auditor',         'Read-only Auditor',           'Read-only access to records within authorized scope.', FALSE)
ON DUPLICATE KEY UPDATE name = VALUES(name);

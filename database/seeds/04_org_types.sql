-- ==============================================================
-- Seed 04: Base organization types (hierarchy configurable)
-- Run AFTER schema.sql
-- ==============================================================

INSERT INTO org_types (code, name, parent_type_id, description) VALUES
  ('union',    'Union Mission',      NULL, 'Top-level union body (e.g. Eastern or Western Ethiopia Union Mission).'),
  ('field',    'Field',             NULL, 'Field-level administrative unit under a union.'),
  ('mission',  'Mission',            NULL, 'Mission territory under a union (similar to field).'),
  ('district', 'District',          NULL, 'Group of local churches led by a district pastor.'),
  ('church',   'Local Church',       NULL, 'Individual local congregation.')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Link the hierarchy: field/mission under union, district under field/mission, church under district
UPDATE org_types ot1
JOIN org_types ot2 ON ot2.code = 'union'
SET ot1.parent_type_id = ot2.id
WHERE ot1.code IN ('field', 'mission');

UPDATE org_types ot1
JOIN org_types ot2 ON ot2.code IN ('field', 'mission')
SET ot1.parent_type_id = ot2.id
WHERE ot1.code = 'district';

UPDATE org_types ot1
JOIN org_types ot2 ON ot2.code = 'district'
SET ot1.parent_type_id = ot2.id
WHERE ot1.code = 'church';

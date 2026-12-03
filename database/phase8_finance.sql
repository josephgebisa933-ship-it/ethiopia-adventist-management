-- ==============================================================
-- AMMS Phase 8 — Finance Module Schema
-- Run against amms_db AFTER phase 1 schema
-- ==============================================================

SET FOREIGN_KEY_CHECKS = 0;
SET NAMES utf8mb4;

-- --------------------------------------------------------------
-- FINANCE CATEGORIES — chart of accounts (income & expense)
-- org_id NULL = global category; org_id set = org-specific
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS finance_categories (
  id         CHAR(36) PRIMARY KEY,
  org_id     CHAR(36) NULL,                -- NULL = available to all orgs
  code       VARCHAR(30)  NOT NULL,        -- e.g. 'TITHE', 'OFFERING', 'UTIL'
  name       VARCHAR(150) NOT NULL,
  type       ENUM('income','expense') NOT NULL,
  is_system  TINYINT(1) NOT NULL DEFAULT 0, -- system categories can't be deleted
  created_by CHAR(36) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_cat (org_id, code),
  CONSTRAINT fk_cat_org FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE,
  CONSTRAINT fk_cat_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- FINANCE TRANSACTIONS — every income/expense entry.
-- Recorded by treasurer/church admin; approved by a higher org.
-- Status: pending → approved | rejected
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS finance_transactions (
  id                CHAR(36) PRIMARY KEY,
  org_id            CHAR(36) NOT NULL,
  category_id       CHAR(36) NULL,
  type              ENUM('income','expense') NOT NULL,
  amount            DECIMAL(14,2) NOT NULL,
  currency          CHAR(3) NOT NULL DEFAULT 'ETB',
  transaction_date  DATE NOT NULL,
  method            ENUM('cash','bank','mobile','cheque','other') NOT NULL DEFAULT 'cash',
  reference_no      VARCHAR(100) NULL,     -- receipt / voucher number
  description       VARCHAR(500) NULL,
  status            ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  rejection_reason  VARCHAR(500) NULL,
  recorded_by       CHAR(36) NOT NULL,
  approved_by       CHAR(36) NULL,
  approved_at       TIMESTAMP NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_fintx_org (org_id),
  KEY idx_fintx_date (transaction_date),
  KEY idx_fintx_status (status),
  CONSTRAINT fk_fintx_org    FOREIGN KEY (org_id)      REFERENCES organizations(id) ON DELETE CASCADE,
  CONSTRAINT fk_fintx_cat    FOREIGN KEY (category_id) REFERENCES finance_categories(id) ON DELETE SET NULL,
  CONSTRAINT fk_fintx_rec    FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_fintx_appr   FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_fintx_amount CHECK (amount > 0)
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- FINANCE BUDGETS — annual planned amount per org & category
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS finance_budgets (
  id             CHAR(36) PRIMARY KEY,
  org_id         CHAR(36) NOT NULL,
  category_id    CHAR(36) NOT NULL,
  budget_year    SMALLINT UNSIGNED NOT NULL,
  planned_amount DECIMAL(14,2) NOT NULL,
  notes          VARCHAR(500) NULL,
  created_by     CHAR(36) NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_budget (org_id, category_id, budget_year),
  CONSTRAINT fk_bud_org  FOREIGN KEY (org_id)      REFERENCES organizations(id) ON DELETE CASCADE,
  CONSTRAINT fk_bud_cat  FOREIGN KEY (category_id) REFERENCES finance_categories(id) ON DELETE CASCADE,
  CONSTRAINT fk_bud_user FOREIGN KEY (created_by)  REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_bud_amount CHECK (planned_amount >= 0)
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- Seed system categories (org_id NULL — available to every org)
-- Income: tithes & offerings; Expense: standard church outlays
-- --------------------------------------------------------------
INSERT INTO finance_categories (id, org_id, code, name, type, is_system, created_by) VALUES
  ('00000000-0000-4000-8000-00000000f001', NULL, 'TITHE',      'Tithe',                 'income',  1, NULL),
  ('00000000-0000-4000-8000-00000000f002', NULL, 'OFFERING',   'Church Offering',       'income',  1, NULL),
  ('00000000-0000-4000-8000-00000000f003', NULL, 'THANKS',     'Thank Offering',        'income',  1, NULL),
  ('00000000-0000-4000-8000-00000000f004', NULL, 'PROJECT',    'Project / Building Fund','income', 1, NULL),
  ('00000000-0000-4000-8000-00000000f005', NULL, 'OTHER_IN',   'Other Income',          'income',  1, NULL),
  ('00000000-0000-4000-8000-00000000f006', NULL, 'SALARY',    'Salaries & Allowances', 'expense', 1, NULL),
  ('00000000-0000-4000-8000-00000000f007', NULL, 'UTIL',      'Utilities (Water/Power)','expense', 1, NULL),
  ('00000000-0000-4000-8000-00000000f008', NULL, 'MAINT',     'Maintenance & Repairs',  'expense', 1, NULL),
  ('00000000-0000-4000-8000-00000000f009', NULL, 'EVANG',     'Evangelism & Outreach',  'expense', 1, NULL),
  ('00000000-0000-4000-8000-00000000f00a', NULL, 'OTHER_OUT', 'Other Expense',         'expense', 1, NULL)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- --------------------------------------------------------------
-- Seed permissions for the finance module
-- --------------------------------------------------------------
INSERT INTO permissions (code, name, module, is_dangerous) VALUES
  ('finance:read',    'View finance records',      'finance', FALSE),
  ('finance:create',  'Record transactions',       'finance', TRUE),
  ('finance:update',  'Edit pending transactions', 'finance', TRUE),
  ('finance:approve', 'Approve transactions',      'finance', TRUE),
  ('finance:delete',  'Void transactions',         'finance', TRUE),
  ('finance:budget',  'Manage budgets',            'finance', TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- --------------------------------------------------------------
-- Grant permissions to roles
-- --------------------------------------------------------------
-- Union / Field admins: full finance control
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'union_admin'
  AND p.code IN ('finance:read','finance:create','finance:update','finance:approve','finance:delete','finance:budget');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'field_admin'
  AND p.code IN ('finance:read','finance:create','finance:update','finance:approve','finance:delete','finance:budget');

-- Treasurers: record & report, cannot approve
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'treasurer'
  AND p.code IN ('finance:read','finance:create','finance:update','finance:budget');

-- Church admins: record only
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'church_admin'
  AND p.code IN ('finance:read','finance:create');

-- Auditors: read-only
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'auditor'
  AND p.code = 'finance:read';

SET FOREIGN_KEY_CHECKS = 1;

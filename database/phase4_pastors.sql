-- ==============================================================
-- AMMS Phase 4 — Pastor Recruitment & Employment Schema
-- Run against amms_db AFTER phase 1 schema + phase 3
-- ==============================================================

SET FOREIGN_KEY_CHECKS = 0;
SET NAMES utf8mb4;

-- --------------------------------------------------------------
-- PASTOR PROFILES — ministerial identity attached to a person.
-- A pastor remains one person even across orgs and positions.
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pastor_profiles (
  id               CHAR(36) PRIMARY KEY,
  person_id        CHAR(36) NOT NULL UNIQUE,
  ordination_status ENUM('none','licensed','ordained') NOT NULL DEFAULT 'none',
  ordination_date  DATE NULL,
  conference_name  VARCHAR(200) NULL,             -- ordaining conference/field
  education_level  ENUM('none','certificate','diploma','bachelors','masters','doctorate')
                   NOT NULL DEFAULT 'none',
  seminary         VARCHAR(200) NULL,
  languages        VARCHAR(255) NULL,
  years_ministry   INT UNSIGNED NULL,
  marital_status   ENUM('single','married','divorced','widowed') NULL,
  spouse_name      VARCHAR(200) NULL,
  status           ENUM('active','inactive','retired') NOT NULL DEFAULT 'active',
  notes            TEXT NULL,
  created_by       CHAR(36) NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_pastor_status (status),
  CONSTRAINT fk_pastor_person FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE,
  CONSTRAINT fk_pastor_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- PASTOR APPLICATIONS — recruitment pipeline.
-- Status flow: submitted → screening → interview → offer → hired | rejected | withdrawn
-- Hiring (creating an employment) is a separate, explicit step.
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pastor_applications (
  id               CHAR(36) PRIMARY KEY,
  person_id        CHAR(36) NOT NULL,
  org_id           CHAR(36) NOT NULL,              -- org handling the recruitment
  position_sought  VARCHAR(150) NOT NULL,
  ordination_status ENUM('none','licensed','ordained') NOT NULL DEFAULT 'none',
  education_level  ENUM('none','certificate','diploma','bachelors','masters','doctorate')
                   NOT NULL DEFAULT 'none',
  experience_years INT UNSIGNED NULL,
  motivation       TEXT NULL,
  status           ENUM('submitted','screening','interview','offer','hired',
                        'rejected','withdrawn') NOT NULL DEFAULT 'submitted',
  review_note      VARCHAR(500) NULL,
  reviewed_by      CHAR(36) NULL,
  reviewed_at      TIMESTAMP NULL,
  applied_date     DATE NOT NULL,
  created_by       CHAR(36) NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_papp_status (status),
  KEY idx_papp_org (org_id),
  CONSTRAINT fk_papp_person FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE,
  CONSTRAINT fk_papp_org    FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE RESTRICT,
  CONSTRAINT fk_papp_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- PASTOR EMPLOYMENTS — a pastor employed by an org in a position.
-- One pastor may have history of many employments, but only one active.
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pastor_employments (
  id               CHAR(36) PRIMARY KEY,
  pastor_id        CHAR(36) NOT NULL,
  org_id           CHAR(36) NOT NULL,
  position         VARCHAR(150) NOT NULL,          -- e.g. 'District Pastor'
  employment_type   ENUM('full_time','part_time','stipend','volunteer') NOT NULL DEFAULT 'full_time',
  start_date       DATE NOT NULL,
  end_date         DATE NULL,
  status           ENUM('active','ended','terminated') NOT NULL DEFAULT 'active',
  end_reason       VARCHAR(500) NULL,
  created_by       CHAR(36) NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_pemp_org (org_id),
  KEY idx_pemp_pastor (pastor_id),
  CONSTRAINT fk_pemp_pastor FOREIGN KEY (pastor_id) REFERENCES pastor_profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_pemp_org    FOREIGN KEY (org_id)    REFERENCES organizations(id) ON DELETE RESTRICT,
  CONSTRAINT chk_pemp_dates CHECK (end_date IS NULL OR end_date >= start_date)
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- PASTOR HISTORY — append-only. Never update or delete rows here.
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pastor_history (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pastor_id        CHAR(36) NOT NULL,
  employment_id    CHAR(36) NULL,
  event_type       VARCHAR(50) NOT NULL,           -- registered, employed, ended, status_changed…
  from_status      VARCHAR(50) NULL,
  to_status        VARCHAR(50) NULL,
  from_org_id      CHAR(36) NULL,
  to_org_id        CHAR(36) NULL,
  note             VARCHAR(500) NULL,
  performed_by     CHAR(36) NULL,
  event_date       DATE NOT NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_phist_pastor (pastor_id),
  CONSTRAINT fk_phist_pastor  FOREIGN KEY (pastor_id) REFERENCES pastor_profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_phist_user   FOREIGN KEY (performed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- Seed permissions for the pastors module
-- --------------------------------------------------------------
INSERT INTO permissions (code, name, module, is_dangerous) VALUES
  ('pastor:read',            'View pastor records',            'pastor', FALSE),
  ('pastor:create',          'Register pastors',               'pastor', TRUE),
  ('pastor:update',         'Update pastor records',          'pastor', TRUE),
  ('pastor:recruit',        'Manage recruitment applications','pastor', TRUE),
  ('pastor:recruit:approve','Approve recruitment decisions',  'pastor', TRUE),
  ('pastor:employ',         'Create/end pastor employments',  'pastor', TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- --------------------------------------------------------------
-- Grant permissions to roles
-- --------------------------------------------------------------
-- Union / Field admins: full recruitment + employment control
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'union_admin'
  AND p.code IN ('pastor:read','pastor:create','pastor:update','pastor:recruit',
                 'pastor:recruit:approve','pastor:employ');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'field_admin'
  AND p.code IN ('pastor:read','pastor:create','pastor:update','pastor:recruit',
                 'pastor:recruit:approve','pastor:employ');

-- Church admins manage recruitment intake in their church
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'church_admin'
  AND p.code IN ('pastor:read','pastor:recruit');

-- Pastors and auditors: read-only
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code IN ('pastor','auditor')
  AND p.code = 'pastor:read';

SET FOREIGN_KEY_CHECKS = 1;

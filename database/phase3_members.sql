-- ==============================================================
-- AMMS Phase 3 — Membership Management Schema
-- Run against amms_db AFTER phase 1 schema
-- ==============================================================

SET FOREIGN_KEY_CHECKS = 0;
SET NAMES utf8mb4;

-- --------------------------------------------------------------
-- PERSONS — single identity record (member, pastor, employee)
-- A person's identity is separate from any role they hold.
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS persons (
  id               CHAR(36) PRIMARY KEY,
  first_name       VARCHAR(100) NOT NULL,
  middle_name      VARCHAR(100) NULL,
  last_name        VARCHAR(100) NOT NULL,
  gender           ENUM('male','female') NOT NULL,
  date_of_birth    DATE NULL,
  place_of_birth   VARCHAR(200) NULL,
  national_id      VARCHAR(100) NULL,
  phone_primary    VARCHAR(50)  NULL,
  phone_secondary  VARCHAR(50)  NULL,
  email            VARCHAR(255) NULL,
  address_line     VARCHAR(255) NULL,
  city             VARCHAR(100) NULL,
  region           VARCHAR(100) NULL,
  country          VARCHAR(100) NOT NULL DEFAULT 'Ethiopia',
  photo_url        VARCHAR(500) NULL,
  created_by       CHAR(36) NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at       TIMESTAMP NULL,
  KEY idx_person_name (last_name, first_name),
  KEY idx_person_phone (phone_primary),
  CONSTRAINT fk_person_creator FOREIGN KEY (created_by)
    REFERENCES users(id) ON DELETE SET NULL
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- FAMILIES — household / family unit
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS families (
  id           CHAR(36) PRIMARY KEY,
  family_name  VARCHAR(200) NOT NULL,
  head_person_id CHAR(36) NULL,
  org_id       CHAR(36) NOT NULL,          -- church they belong to
  address_line VARCHAR(255) NULL,
  city         VARCHAR(100) NULL,
  region       VARCHAR(100) NULL,
  notes        TEXT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_fam_org  FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE RESTRICT,
  CONSTRAINT fk_fam_head FOREIGN KEY (head_person_id) REFERENCES persons(id) ON DELETE SET NULL
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- FAMILY MEMBERS — person ↔ family relationship
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS family_members (
  id          CHAR(36) PRIMARY KEY,
  family_id   CHAR(36) NOT NULL,
  person_id   CHAR(36) NOT NULL,
  relationship ENUM('head','spouse','child','parent','sibling','other') NOT NULL DEFAULT 'other',
  joined_at   DATE NULL,
  UNIQUE KEY uq_fm (family_id, person_id),
  CONSTRAINT fk_fm_family FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
  CONSTRAINT fk_fm_person FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- MEMBERSHIP RECORDS — official church membership
-- One active record per person at a time.
-- Person identity (persons table) is preserved across transfers.
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS membership_records (
  id                CHAR(36) PRIMARY KEY,
  person_id         CHAR(36) NOT NULL,
  membership_number VARCHAR(30) NOT NULL,
  org_id            CHAR(36) NOT NULL,          -- current church
  status            ENUM(
    'pending_approval',
    'active',
    'transferred_out',
    'missing',
    'deceased',
    'removed',
    'suspended'
  ) NOT NULL DEFAULT 'pending_approval',
  membership_type   ENUM('baptism','profession_of_faith','rebaptism','transfer') NOT NULL,
  baptism_date      DATE NULL,
  baptism_place     VARCHAR(200) NULL,
  baptism_pastor_id CHAR(36) NULL,              -- FK to persons (pastor), Phase 4
  admission_date    DATE NULL,
  approved_by       CHAR(36) NULL,              -- FK to users
  approved_at       TIMESTAMP NULL,
  notes             TEXT NULL,
  created_by        CHAR(36) NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_membership_number (membership_number),
  KEY idx_mr_person (person_id),
  KEY idx_mr_org    (org_id),
  KEY idx_mr_status (status),
  CONSTRAINT fk_mr_person  FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE RESTRICT,
  CONSTRAINT fk_mr_org     FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE RESTRICT,
  CONSTRAINT fk_mr_approver FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_mr_creator  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- MEMBERSHIP HISTORY — audit trail of every status change
-- Append-only. Never update or delete rows here.
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS membership_history (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  membership_id    CHAR(36) NOT NULL,
  person_id        CHAR(36) NOT NULL,
  event_type       ENUM(
    'registered','approved','transferred_in','transferred_out',
    'suspended','reinstated','deceased','removed','status_changed'
  ) NOT NULL,
  from_status      VARCHAR(50) NULL,
  to_status        VARCHAR(50) NULL,
  from_org_id      CHAR(36) NULL,
  to_org_id        CHAR(36) NULL,
  note             TEXT NULL,
  performed_by     CHAR(36) NULL,
  event_date       DATE NOT NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_mh_membership (membership_id),
  KEY idx_mh_person     (person_id),
  CONSTRAINT fk_mh_membership FOREIGN KEY (membership_id)
    REFERENCES membership_records(id) ON DELETE CASCADE,
  CONSTRAINT fk_mh_person FOREIGN KEY (person_id)
    REFERENCES persons(id) ON DELETE CASCADE,
  CONSTRAINT fk_mh_performer FOREIGN KEY (performed_by)
    REFERENCES users(id) ON DELETE SET NULL
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- MEMBERSHIP TRANSFER REQUESTS
-- Formal workflow: pending → approved/rejected
-- Transfer does NOT happen until an authorized user approves.
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS membership_transfers (
  id                CHAR(36) PRIMARY KEY,
  membership_id     CHAR(36) NOT NULL,
  person_id         CHAR(36) NOT NULL,
  from_org_id       CHAR(36) NOT NULL,
  to_org_id         CHAR(36) NOT NULL,
  reason            TEXT NULL,
  requested_by      CHAR(36) NOT NULL,          -- user who submitted
  requested_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status            ENUM('pending','approved','rejected','cancelled') NOT NULL DEFAULT 'pending',
  reviewed_by       CHAR(36) NULL,
  reviewed_at       TIMESTAMP NULL,
  review_note       TEXT NULL,
  transfer_letter_url VARCHAR(500) NULL,
  effective_date    DATE NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_mt_membership (membership_id),
  KEY idx_mt_status     (status),
  CONSTRAINT fk_mt_membership  FOREIGN KEY (membership_id)  REFERENCES membership_records(id) ON DELETE RESTRICT,
  CONSTRAINT fk_mt_person      FOREIGN KEY (person_id)      REFERENCES persons(id) ON DELETE RESTRICT,
  CONSTRAINT fk_mt_from_org    FOREIGN KEY (from_org_id)    REFERENCES organizations(id) ON DELETE RESTRICT,
  CONSTRAINT fk_mt_to_org      FOREIGN KEY (to_org_id)      REFERENCES organizations(id) ON DELETE RESTRICT,
  CONSTRAINT fk_mt_requester   FOREIGN KEY (requested_by)   REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_mt_reviewer    FOREIGN KEY (reviewed_by)    REFERENCES users(id) ON DELETE SET NULL
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- MEMBERSHIP NUMBER SEQUENCE (auto-increment helper)
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS membership_sequences (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE = InnoDB;

-- Seed permissions for membership module
INSERT INTO permissions (code, name, module, is_dangerous) VALUES
  ('member:read',     'View members',                'member', FALSE),
  ('member:create',   'Register new members',        'member', FALSE),
  ('member:update',   'Update member records',       'member', TRUE),
  ('member:approve',  'Approve membership',          'member', TRUE),
  ('member:transfer', 'Request membership transfer', 'member', TRUE),
  ('member:transfer:approve', 'Approve membership transfer', 'member', TRUE),
  ('member:status',   'Change membership status',   'member', TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Grant membership permissions to relevant roles
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'union_admin'
  AND p.code IN ('member:read','member:create','member:update','member:approve','member:transfer','member:transfer:approve','member:status');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'field_admin'
  AND p.code IN ('member:read','member:create','member:update','member:approve','member:transfer','member:transfer:approve','member:status');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'church_admin'
  AND p.code IN ('member:read','member:create','member:update','member:approve','member:transfer');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'membership_clerk'
  AND p.code IN ('member:read','member:create','member:update');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code IN ('pastor','auditor')
  AND p.code = 'member:read';

SET FOREIGN_KEY_CHECKS = 1;

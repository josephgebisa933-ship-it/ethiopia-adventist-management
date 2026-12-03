-- ==============================================================
-- AMMS — Adventist Ministry Management System (Ethiopia)
-- Phase 1 Database Schema
-- Target: MySQL 8.x (XAMPP)
-- Run order: schema.sql → seeds/01..05
-- ==============================================================

SET FOREIGN_KEY_CHECKS = 0;
SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- --------------------------------------------------------------
-- ORGANIZATION TYPES (configurable org levels)
-- e.g. Union, Field, Mission, District, Local Church
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS org_types (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code         VARCHAR(50)  NOT NULL,
  name         VARCHAR(100) NOT NULL,
  parent_type_id INT UNSIGNED NULL,
  description  TEXT NULL,
  status       ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_org_types_code (code),
  CONSTRAINT fk_org_types_parent FOREIGN KEY (parent_type_id)
    REFERENCES org_types(id) ON DELETE SET NULL
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- ORGANIZATIONS (hierarchical org tree)
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS organizations (
  id              CHAR(36) PRIMARY KEY,              -- UUID
  org_type_id     INT UNSIGNED NOT NULL,
  parent_org_id   CHAR(36) NULL,
  name            VARCHAR(200) NOT NULL,
  code            VARCHAR(50)  NULL,                 -- internal shorthand code
  address_line    VARCHAR(255) NULL,
  city            VARCHAR(100)  NULL,
  region          VARCHAR(100)  NULL,
  country         VARCHAR(100)  NOT NULL DEFAULT 'Ethiopia',
  phone           VARCHAR(50)  NULL,
  email           VARCHAR(255) NULL,
  website         VARCHAR(255) NULL,
  admin_user_id   CHAR(36) NULL,                     -- FK added after users table
  status          ENUM('active', 'inactive', 'archived') NOT NULL DEFAULT 'active',
  registration_date DATE NULL,
  created_by      CHAR(36) NULL,                     -- FK added after users table
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at      TIMESTAMP NULL,                   -- soft delete marker
  UNIQUE KEY uq_org_name_parent (name, parent_org_id),
  KEY idx_org_type (org_type_id),
  KEY idx_org_parent (parent_org_id),
  KEY idx_org_status (status),
  CONSTRAINT fk_org_type FOREIGN KEY (org_type_id)
    REFERENCES org_types(id) ON DELETE RESTRICT,
  CONSTRAINT fk_org_parent FOREIGN KEY (parent_org_id)
    REFERENCES organizations(id) ON DELETE RESTRICT
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- ROLES
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code       VARCHAR(50)  NOT NULL,          -- e.g. 'super_admin', 'union_admin'
  name       VARCHAR(100) NOT NULL,
  description TEXT NULL,
  is_system  BOOLEAN NOT NULL DEFAULT FALSE, -- system roles cannot be deleted
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_role_code (code)
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- PERMISSIONS
-- Fine-grained permission codes: 'module:action[:scope]'
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS permissions (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code       VARCHAR(100) NOT NULL,           -- e.g. 'member:create'
  name       VARCHAR(150) NOT NULL,
  module     VARCHAR(50)  NOT NULL,           -- e.g. 'member', 'finance'
  is_dangerous BOOLEAN NOT NULL DEFAULT FALSE, -- high-privilege perms flagged
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_perm_code (code),
  KEY idx_perm_module (module)
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- ROLE ↔ PERMISSION M:N
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS role_permissions (
  role_id       INT UNSIGNED NOT NULL,
  permission_id INT UNSIGNED NOT NULL,
  granted_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  granted_by    CHAR(36) NULL,                -- FK to users added below
  PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_rp_role FOREIGN KEY (role_id)
    REFERENCES roles(id) ON DELETE CASCADE,
  CONSTRAINT fk_rp_perm FOREIGN KEY (permission_id)
    REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- USERS (login credentials)
-- Identity details live in persons table (Phase 3)
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id                  CHAR(36) PRIMARY KEY,    -- UUID
  email               VARCHAR(255) NOT NULL,
  password_hash       VARCHAR(255) NOT NULL,
  full_name           VARCHAR(200) NOT NULL,
  phone               VARCHAR(50)  NULL,
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  failed_login_attempts INT UNSIGNED NOT NULL DEFAULT 0,
  locked_until        TIMESTAMP NULL,
  last_login_at       TIMESTAMP NULL,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at          TIMESTAMP NULL,          -- soft delete only
  UNIQUE KEY uq_user_email (email),
  KEY idx_user_active (is_active)
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- USER ↔ ORGANIZATION ↔ ROLE assignments
-- A user may hold a different role in each org.
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_org_roles (
  id         CHAR(36) PRIMARY KEY,             -- UUID
  user_id    CHAR(36) NOT NULL,
  org_id     CHAR(36) NOT NULL,
  role_id    INT UNSIGNED NOT NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  assigned_by CHAR(36) NULL,                   -- FK added below
  expires_at TIMESTAMP NULL,                   -- optional time-boxed access
  UNIQUE KEY uq_uor_user_org_role (user_id, org_id, role_id),
  KEY idx_uor_user (user_id),
  KEY idx_uor_org (org_id),
  CONSTRAINT fk_uor_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_uor_org  FOREIGN KEY (org_id)
    REFERENCES organizations(id) ON DELETE RESTRICT,
  CONSTRAINT fk_uor_role FOREIGN KEY (role_id)
    REFERENCES roles(id) ON DELETE RESTRICT
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- REFRESH TOKENS (server-side, revocable)
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          CHAR(36) PRIMARY KEY,             -- UUID of the token row
  user_id     CHAR(36) NOT NULL,
  token_hash  CHAR(64) NOT NULL,                -- SHA-256 hex of JWT
  token_family CHAR(36) NULL,                   -- rotation family (reuse detection)
  user_agent  VARCHAR(255) NULL,
  ip_address  VARCHAR(45)  NULL,
  expires_at  TIMESTAMP NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at  TIMESTAMP NULL,
  replaced_by CHAR(36) NULL,                    -- id of successor token row
  KEY idx_rt_user (user_id),
  KEY idx_rt_hash (token_hash),
  CONSTRAINT fk_rt_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- PASSWORD RESET TOKENS
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id          CHAR(36) PRIMARY KEY,
  user_id     CHAR(36) NOT NULL,
  token_hash  CHAR(64) NOT NULL,
  expires_at  TIMESTAMP NOT NULL,
  used_at     TIMESTAMP NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_ip  VARCHAR(45) NULL,
  KEY idx_prt_user (user_id),
  KEY idx_prt_hash (token_hash),
  CONSTRAINT fk_prt_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- AUDIT LOGS (append-only)
-- No UPDATE or DELETE is ever issued against this table.
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  action      ENUM('CREATE','UPDATE','DELETE','LOGIN','LOGOUT',
                   'APPROVE','REJECT','TRANSFER','EXPORT') NOT NULL,
  table_name  VARCHAR(100) NOT NULL,
  record_id   VARCHAR(64)  NULL,
  old_data    JSON NULL,
  new_data    JSON NULL,
  performed_by CHAR(36) NULL,                   -- FK to users added below
  ip_address  VARCHAR(45) NULL,
  description TEXT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_audit_table_record (table_name, record_id),
  KEY idx_audit_user (performed_by),
  KEY idx_audit_created (created_at)
) ENGINE = InnoDB;

-- --------------------------------------------------------------
-- LATE FOREIGN KEYS (after users table exists)
-- --------------------------------------------------------------
ALTER TABLE organizations
  ADD CONSTRAINT fk_org_admin FOREIGN KEY (admin_user_id)
    REFERENCES users(id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_org_creator FOREIGN KEY (created_by)
    REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE role_permissions
  ADD CONSTRAINT fk_rp_granter FOREIGN KEY (granted_by)
    REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE user_org_roles
  ADD CONSTRAINT fk_uor_assigner FOREIGN KEY (assigned_by)
    REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE audit_logs
  ADD CONSTRAINT fk_audit_user FOREIGN KEY (performed_by)
    REFERENCES users(id) ON DELETE SET NULL;

SET FOREIGN_KEY_CHECKS = 1;

-- ==============================================================
-- End of Phase 1 schema
-- Phase 2+ tables (persons, members, pastors, ministries, finance,
-- attendance, events, committees, documents, notifications, sync)
-- are defined in their respective phase migrations.
-- ==============================================================

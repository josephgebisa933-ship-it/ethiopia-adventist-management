/**
 * auditLogger.js — Utility to record audit log entries.
 *
 * Call writeAuditLog(db, payload) from service layers after any
 * CREATE / UPDATE / soft-DELETE / APPROVE action.
 *
 * Audit records are NEVER updated or deleted (append-only).
 */
const db     = require('../config/db');
const logger = require('../utils/logger');

/**
 * @param {object} payload
 * @param {string} payload.action       - From AUDIT_ACTIONS constants
 * @param {string} payload.tableName    - e.g. 'users', 'members'
 * @param {string|null} payload.recordId - PK of the affected row
 * @param {object|null} payload.oldData  - Snapshot before change
 * @param {object|null} payload.newData  - Snapshot after change
 * @param {string} payload.performedBy  - userId of the acting user
 * @param {string|null} payload.ipAddress
 * @param {string|null} payload.description - Human-readable note
 */
const writeAuditLog = async ({
  action,
  tableName,
  recordId   = null,
  oldData    = null,
  newData    = null,
  performedBy,
  ipAddress  = null,
  description = null,
}) => {
  try {
    await db.execute(
      `INSERT INTO audit_logs
         (action, table_name, record_id, old_data, new_data,
          performed_by, ip_address, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        action,
        tableName,
        recordId,
        oldData    ? JSON.stringify(oldData)  : null,
        newData    ? JSON.stringify(newData)  : null,
        performedBy,
        ipAddress,
        description,
      ]
    );
  } catch (err) {
    // Audit failure must NOT crash the main request — log it instead
    logger.error('[auditLogger] Failed to write audit log:', err);
  }
};

module.exports = { writeAuditLog };

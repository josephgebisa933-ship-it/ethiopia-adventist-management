/**
 * generateId.js — Unique identifier utilities.
 */
const { v4: uuidv4 } = require('uuid');

/**
 * Generate a standard UUID v4.
 */
const generateUUID = () => uuidv4();

/**
 * Generate a human-readable membership number.
 * Format: MBR-YYYYMMDD-XXXXX (e.g. MBR-20240115-00142)
 * The sequential part is provided by the caller (usually a DB sequence).
 *
 * @param {number} sequence - Sequential integer from DB
 * @returns {string}
 */
const generateMembershipNumber = (sequence) => {
  const date = new Date();
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
  const seq = String(sequence).padStart(5, '0');
  return `MBR-${dateStr}-${seq}`;
};

/**
 * Generate a document reference code.
 * Format: DOC-PREFIX-YYYYMMDD-XXXXX
 */
const generateDocRef = (prefix, sequence) => {
  const date = new Date();
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
  const seq = String(sequence).padStart(5, '0');
  return `DOC-${prefix.toUpperCase()}-${dateStr}-${seq}`;
};

module.exports = { generateUUID, generateMembershipNumber, generateDocRef };

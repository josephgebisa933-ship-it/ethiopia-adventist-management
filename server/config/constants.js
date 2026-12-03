/**
 * constants.js — Application-wide constant values.
 */

module.exports = {
  // Pagination defaults
  DEFAULT_PAGE_SIZE: 25,
  MAX_PAGE_SIZE: 200,

  // Upload limits
  MAX_FILE_SIZE_MB: 10,
  ALLOWED_MIME_TYPES: [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ],

  // Audit action types
  AUDIT_ACTIONS: {
    CREATE:   'CREATE',
    UPDATE:   'UPDATE',
    DELETE:   'DELETE',       // soft-delete only
    LOGIN:    'LOGIN',
    LOGOUT:   'LOGOUT',
    APPROVE:  'APPROVE',
    REJECT:   'REJECT',
    TRANSFER: 'TRANSFER',
    EXPORT:   'EXPORT',
  },

  // Generic status values shared across modules
  STATUS: {
    ACTIVE:    'active',
    INACTIVE:  'inactive',
    PENDING:   'pending',
    APPROVED:  'approved',
    REJECTED:  'rejected',
    SUSPENDED: 'suspended',
  },

  // Cookie name for refresh token
  REFRESH_TOKEN_COOKIE: 'amms_refresh_token',
};

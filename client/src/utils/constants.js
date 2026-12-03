/** Application-wide constants */

export const API_BASE = '/api/v1';

export const TOKEN_REFRESH_THRESHOLD_MS = 2 * 60 * 1000; // 2 minutes

export const STORAGE_KEYS = {
  USER: 'amms_user',
};

export const ROLE_LABELS = {
  super_admin:      'System Super Administrator',
  union_admin:      'Union Administrator',
  field_admin:      'Field/Mission Administrator',
  district_admin:   'District Administrator',
  church_admin:     'Local Church Administrator',
  pastor:           'Pastor',
  membership_clerk: 'Membership Clerk',
  treasurer:        'Treasurer',
  ministry_leader:  'Ministry Leader',
  auditor:          'Read-only Auditor',
};

export const SYNC_STATUS = {
  SYNCED: 'synced',
  PENDING: 'pending',
  CONFLICT: 'conflict',
  FAILED: 'failed',
};

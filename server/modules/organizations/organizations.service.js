/**
 * organizations.service.js — Business logic for organizational hierarchy.
 */
const { v4: uuidv4 } = require('uuid');
const db  = require('../../config/db');
const { writeAuditLog } = require('../../middleware/auditLogger');
const { AUDIT_ACTIONS, DEFAULT_PAGE_SIZE } = require('../../config/constants');
const { AppError } = require('../../middleware/errorHandler');

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Collect all descendant org IDs (for scope enforcement). */
const getDescendantIds = async (orgId) => {
  const [rows] = await db.execute(
    `WITH RECURSIVE tree AS (
       SELECT id FROM organizations WHERE id = ? AND deleted_at IS NULL
       UNION ALL
       SELECT o.id FROM organizations o
       JOIN tree t ON o.parent_org_id = t.id
       WHERE o.deleted_at IS NULL
     )
     SELECT id FROM tree`,
    [orgId]
  );
  return rows.map(r => r.id);
};

// ── Service functions ─────────────────────────────────────────────────────────

/** List organizations, paged, with optional filters. */
const listOrganizations = async ({ orgScope, search, org_type_id, parent_org_id, status = 'active', page = 1, limit = DEFAULT_PAGE_SIZE }) => {
  const offset = (page - 1) * limit;
  const params = [];
  let where = `o.deleted_at IS NULL`;

  if (!orgScope.isSuperAdmin) {
    // Build the full set of orgs in scope (including descendants)
    const allIds = new Set();
    for (const id of orgScope.orgIds) {
      const descs = await getDescendantIds(id);
      descs.forEach(d => allIds.add(d));
    }
    if (allIds.size === 0) return { rows: [], total: 0, page, limit };
    const ph = [...allIds].map(() => '?').join(',');
    where += ` AND o.id IN (${ph})`;
    params.push(...allIds);
  }

  if (status && status !== 'all') {
    where += ` AND o.status = ?`;
    params.push(status);
  }
  if (org_type_id) {
    where += ` AND o.org_type_id = ?`;
    params.push(org_type_id);
  }
  if (parent_org_id === 'null' || parent_org_id === 'root') {
    where += ` AND o.parent_org_id IS NULL`;
  } else if (parent_org_id) {
    where += ` AND o.parent_org_id = ?`;
    params.push(parent_org_id);
  }
  if (search) {
    where += ` AND (o.name LIKE ? OR o.code LIKE ?)`;
    params.push(`%${search}%`, `%${search}%`);
  }

  const [[{ total }]] = await db.execute(
    `SELECT COUNT(*) AS total FROM organizations o WHERE ${where}`, params
  );

  const [rows] = await db.execute(
    `SELECT o.id, o.name, o.code, o.status, o.region, o.city, o.phone, o.email,
            o.registration_date, o.created_at,
            ot.name AS org_type_name, ot.code AS org_type_code,
            p.name AS parent_name, p.id AS parent_id,
            u.full_name AS admin_name
     FROM organizations o
     JOIN org_types ot ON ot.id = o.org_type_id
     LEFT JOIN organizations p ON p.id = o.parent_org_id
     LEFT JOIN users u ON u.id = o.admin_user_id
     WHERE ${where}
     ORDER BY ot.id ASC, o.name ASC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total, page, limit };
};

/** Get a single organization with children list. */
const getOrganizationById = async (id, orgScope) => {
  const [[org]] = await db.execute(
    `SELECT o.*, ot.name AS org_type_name, ot.code AS org_type_code,
            p.name AS parent_name, u.full_name AS admin_name
     FROM organizations o
     JOIN org_types ot ON ot.id = o.org_type_id
     LEFT JOIN organizations p ON p.id = o.parent_org_id
     LEFT JOIN users u ON u.id = o.admin_user_id
     WHERE o.id = ? AND o.deleted_at IS NULL`,
    [id]
  );
  if (!org) throw new AppError('Organization not found.', 404);

  // Scope check
  if (!orgScope.isSuperAdmin) {
    const allIds = new Set();
    for (const oid of orgScope.orgIds) {
      const descs = await getDescendantIds(oid);
      descs.forEach(d => allIds.add(d));
    }
    if (!allIds.has(id)) throw new AppError('Organization not found.', 404);
  }

  // Load direct children
  const [children] = await db.execute(
    `SELECT o.id, o.name, o.status, ot.name AS org_type_name
     FROM organizations o JOIN org_types ot ON ot.id=o.org_type_id
     WHERE o.parent_org_id = ? AND o.deleted_at IS NULL
     ORDER BY o.name`,
    [id]
  );

  return { ...org, children };
};

/** Get all org types (for dropdowns). */
const getOrgTypes = async () => {
  const [rows] = await db.execute(
    `SELECT id, code, name, parent_type_id FROM org_types WHERE status='active' ORDER BY id`
  );
  return rows;
};

/** Get organizations for a dropdown (id + name only, scoped). */
const getOrganizationsDropdown = async (orgScope) => {
  let where = `o.deleted_at IS NULL AND o.status = 'active'`;
  const params = [];
  if (!orgScope.isSuperAdmin) {
    if (!orgScope.orgIds.length) return [];
    const ph = orgScope.orgIds.map(() => '?').join(',');
    where += ` AND o.id IN (${ph})`;
    params.push(...orgScope.orgIds);
  }
  const [rows] = await db.execute(
    `SELECT o.id, o.name, o.org_type_id, ot.name AS org_type_name, o.parent_org_id
     FROM organizations o JOIN org_types ot ON ot.id = o.org_type_id
     WHERE ${where} ORDER BY o.name`,
    params
  );
  return rows;
};

/** Create a new organization. */
const createOrganization = async ({
  name, org_type_id, parent_org_id, code, address_line,
  city, region, phone, email, website, registration_date,
  performedBy, ipAddress,
}) => {
  // Validate parent exists if given
  if (parent_org_id) {
    const [[parent]] = await db.execute(
      `SELECT id FROM organizations WHERE id = ? AND deleted_at IS NULL`, [parent_org_id]
    );
    if (!parent) throw new AppError('Parent organization not found.', 404);
  }

  const id = uuidv4();
  await db.execute(
    `INSERT INTO organizations
       (id, name, org_type_id, parent_org_id, code, address_line, city, region,
        phone, email, website, registration_date, status, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
    [
      id, name, org_type_id,
      parent_org_id || null,
      code || null, address_line || null, city || null,
      region || null, phone || null, email || null,
      website || null,
      registration_date ? registration_date.toString().split('T')[0] : null,
      performedBy,
    ]
  );

  await writeAuditLog({
    action: AUDIT_ACTIONS.CREATE, tableName: 'organizations',
    recordId: id, newData: { name, org_type_id },
    performedBy, ipAddress, description: `Created organization: ${name}`,
  });

  return getOrganizationById(id, { isSuperAdmin: true });
};

/** Update an organization. */
const updateOrganization = async ({ id, updates, performedBy, ipAddress, orgScope }) => {
  const org = await getOrganizationById(id, orgScope);

  const allowed = ['name','code','address_line','city','region','phone','email',
                   'website','status','registration_date'];
  const setClauses = [];
  const params = [];

  for (const key of allowed) {
    if (updates[key] !== undefined) {
      setClauses.push(`${key} = ?`);
      params.push(updates[key] || null);
    }
  }
  if (!setClauses.length) throw new AppError('No valid fields to update.', 400);

  params.push(id);
  await db.execute(
    `UPDATE organizations SET ${setClauses.join(', ')}, updated_at = UTC_TIMESTAMP() WHERE id = ?`,
    params
  );

  await writeAuditLog({
    action: AUDIT_ACTIONS.UPDATE, tableName: 'organizations',
    recordId: id, oldData: { name: org.name, status: org.status },
    newData: updates, performedBy, ipAddress,
    description: `Updated organization: ${org.name}`,
  });

  return getOrganizationById(id, { isSuperAdmin: true });
};

/** Soft-delete (archive) an organization. */
const archiveOrganization = async ({ id, performedBy, ipAddress, orgScope }) => {
  const org = await getOrganizationById(id, orgScope);

  // Check no active children
  const [[{ cnt }]] = await db.execute(
    `SELECT COUNT(*) AS cnt FROM organizations
     WHERE parent_org_id = ? AND deleted_at IS NULL AND status = 'active'`,
    [id]
  );
  if (cnt > 0) throw new AppError(
    'Cannot archive: this organization has active sub-organizations. Archive or reassign them first.', 400
  );

  await db.execute(
    `UPDATE organizations SET status = 'archived', deleted_at = UTC_TIMESTAMP() WHERE id = ?`,
    [id]
  );

  await writeAuditLog({
    action: AUDIT_ACTIONS.DELETE, tableName: 'organizations',
    recordId: id, oldData: { name: org.name },
    performedBy, ipAddress, description: `Archived organization: ${org.name}`,
  });
};

/** Set the administrator of an organization. */
const setAdministrator = async ({ orgId, userId, performedBy, ipAddress, orgScope }) => {
  await getOrganizationById(orgId, orgScope);
  const [[user]] = await db.execute(
    `SELECT id, full_name FROM users WHERE id = ? AND deleted_at IS NULL AND is_active = TRUE`,
    [userId]
  );
  if (!user) throw new AppError('User not found or inactive.', 404);

  await db.execute(
    `UPDATE organizations SET admin_user_id = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?`,
    [userId, orgId]
  );

  await writeAuditLog({
    action: AUDIT_ACTIONS.UPDATE, tableName: 'organizations',
    recordId: orgId, newData: { admin_user_id: userId },
    performedBy, ipAddress,
    description: `Set ${user.full_name} as administrator of org ${orgId}`,
  });
};

module.exports = {
  listOrganizations, getOrganizationById, getOrgTypes,
  getOrganizationsDropdown, createOrganization, updateOrganization,
  archiveOrganization, setAdministrator,
};

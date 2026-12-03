/**
 * users.service.js — User management business logic.
 */
const { v4: uuidv4 } = require('uuid');
const db  = require('../../config/db');
const { hash } = require('../../utils/hashPassword');
const { writeAuditLog } = require('../../middleware/auditLogger');
const { AUDIT_ACTIONS, DEFAULT_PAGE_SIZE } = require('../../config/constants');
const { AppError } = require('../../middleware/errorHandler');

/**
 * List users (org-scoped, paginated).
 */
const listUsers = async ({ orgScope, search, page = 1, limit = DEFAULT_PAGE_SIZE }) => {
  const offset = (page - 1) * limit;

  let where = `u.deleted_at IS NULL`;
  const params = [];

  if (!orgScope.isSuperAdmin) {
    // Restrict to users assigned to orgs in scope
    const placeholders = orgScope.orgIds.map(() => '?').join(',');
    where += ` AND EXISTS (
      SELECT 1 FROM user_org_roles uor
      WHERE uor.user_id = u.id AND uor.org_id IN (${placeholders})
    )`;
    params.push(...orgScope.orgIds);
  }

  if (search) {
    where += ` AND (u.full_name LIKE ? OR u.email LIKE ?)`;
    params.push(`%${search}%`, `%${search}%`);
  }

  const [countRows] = await db.execute(
    `SELECT COUNT(*) AS total FROM users u WHERE ${where}`,
    params
  );
  const total = countRows[0].total;

  const [rows] = await db.execute(
    `SELECT u.id, u.email, u.full_name, u.phone, u.is_active,
            u.must_change_password, u.last_login_at, u.created_at
     FROM users u
     WHERE ${where}
     ORDER BY u.full_name ASC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total, page, limit };
};

/**
 * Get a single user by ID (org-scoped).
 */
const getUserById = async (userId, orgScope) => {
  const [users] = await db.execute(
    `SELECT id, email, full_name, phone, is_active,
            must_change_password, last_login_at, created_at, updated_at
     FROM users WHERE id = ? AND deleted_at IS NULL`,
    [userId]
  );
  if (!users.length) throw new AppError('User not found.', 404);

  const user = users[0];

  // Verify org scope
  if (!orgScope.isSuperAdmin) {
    const [scope] = await db.execute(
      `SELECT 1 FROM user_org_roles
       WHERE user_id = ? AND org_id IN (${orgScope.orgIds.map(() => '?').join(',')})
       LIMIT 1`,
      [userId, ...orgScope.orgIds]
    );
    if (!scope.length) throw new AppError('User not found.', 404);
  }

  // Fetch role assignments
  const [roles] = await db.execute(
    `SELECT uor.org_id, o.name AS org_name, r.code AS role_code, r.name AS role_name
     FROM user_org_roles uor
     JOIN organizations o ON o.id = uor.org_id
     JOIN roles r ON r.id = uor.role_id
     WHERE uor.user_id = ?`,
    [userId]
  );

  return { ...user, assignments: roles };
};

/**
 * Create a new user (super_admin or union_admin only).
 */
const createUser = async ({ email, full_name, phone, password, performedBy, ipAddress }) => {
  // Check duplicate
  const [existing] = await db.execute(
    `SELECT id FROM users WHERE email = ? AND deleted_at IS NULL`,
    [email]
  );
  if (existing.length) throw new AppError('A user with this email already exists.', 409);

  const userId = uuidv4();
  const passwordHash = await hash(password);

  await db.execute(
    `INSERT INTO users (id, email, full_name, phone, password_hash, is_active, must_change_password)
     VALUES (?, ?, ?, ?, ?, TRUE, TRUE)`,
    [userId, email, full_name, phone || null, passwordHash]
  );

  await writeAuditLog({
    action:      AUDIT_ACTIONS.CREATE,
    tableName:   'users',
    recordId:    userId,
    newData:     { email, full_name },
    performedBy,
    ipAddress,
    description: `Created user: ${email}`,
  });

  return getUserById(userId, { isSuperAdmin: true });
};

/**
 * Update user profile fields.
 */
const updateUser = async ({ userId, updates, performedBy, ipAddress, orgScope }) => {
  const user = await getUserById(userId, orgScope);

  const allowed = {};
  if (updates.full_name !== undefined) allowed.full_name = updates.full_name;
  if (updates.phone     !== undefined) allowed.phone     = updates.phone || null;

  if (!Object.keys(allowed).length) throw new AppError('No valid fields to update.', 400);

  const setClauses = Object.keys(allowed).map((k) => `${k} = ?`).join(', ');

  await db.execute(
    `UPDATE users SET ${setClauses}, updated_at = UTC_TIMESTAMP() WHERE id = ?`,
    [...Object.values(allowed), userId]
  );

  await writeAuditLog({
    action:      AUDIT_ACTIONS.UPDATE,
    tableName:   'users',
    recordId:    userId,
    oldData:     { full_name: user.full_name, phone: user.phone },
    newData:     allowed,
    performedBy,
    ipAddress,
    description: `Updated user: ${user.email}`,
  });

  return getUserById(userId, orgScope);
};

/**
 * Deactivate (soft-delete) a user.
 */
const deactivateUser = async ({ userId, performedBy, ipAddress, orgScope }) => {
  await getUserById(userId, orgScope); // scope check

  if (userId === performedBy) throw new AppError('You cannot deactivate your own account.', 400);

  await db.execute(
    `UPDATE users SET is_active = FALSE, deleted_at = UTC_TIMESTAMP() WHERE id = ?`,
    [userId]
  );

  // Revoke all sessions
  await db.execute(
    `UPDATE refresh_tokens SET revoked_at = UTC_TIMESTAMP()
     WHERE user_id = ? AND revoked_at IS NULL`,
    [userId]
  );

  await writeAuditLog({
    action:      AUDIT_ACTIONS.DELETE,
    tableName:   'users',
    recordId:    userId,
    performedBy,
    ipAddress,
    description: `User deactivated by ${performedBy}.`,
  });
};

/**
 * Assign a role to a user within an organization.
 */
const assignRole = async ({ userId, orgId, roleId, performedBy, ipAddress }) => {
  // Check the target user exists
  const [users] = await db.execute(
    `SELECT id, email FROM users WHERE id = ? AND deleted_at IS NULL`,
    [userId]
  );
  if (!users.length) throw new AppError('User not found.', 404);

  // Check the org exists
  const [orgs] = await db.execute(
    `SELECT id FROM organizations WHERE id = ? AND deleted_at IS NULL`,
    [orgId]
  );
  if (!orgs.length) throw new AppError('Organization not found.', 404);

  // Check the role exists
  const [roles] = await db.execute(`SELECT id, code FROM roles WHERE id = ?`, [roleId]);
  if (!roles.length) throw new AppError('Role not found.', 404);

  const assignmentId = uuidv4();

  await db.execute(
    `INSERT IGNORE INTO user_org_roles (id, user_id, org_id, role_id, assigned_by)
     VALUES (?, ?, ?, ?, ?)`,
    [assignmentId, userId, orgId, roleId, performedBy]
  );

  await writeAuditLog({
    action:      AUDIT_ACTIONS.UPDATE,
    tableName:   'user_org_roles',
    recordId:    assignmentId,
    newData:     { userId, orgId, roleId },
    performedBy,
    ipAddress,
    description: `Assigned role ${roles[0].code} to user ${users[0].email} in org ${orgId}.`,
  });
};

module.exports = {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  deactivateUser,
  assignRole,
};

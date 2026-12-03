/**
 * auth.service.js — Business logic for authentication.
 *
 * Responsibilities:
 *  - Validate credentials
 *  - Build JWT payload (with resolved permissions)
 *  - Issue / rotate / revoke refresh tokens
 *  - Password reset workflow
 *  - Account lockout logic
 */
const crypto      = require('crypto');
const { v4: uuidv4 } = require('uuid');
const db          = require('../../config/db');
const env         = require('../../config/env');
const { hash, compare } = require('../../utils/hashPassword');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../../utils/tokenService');
const { writeAuditLog } = require('../../middleware/auditLogger');
const { AUDIT_ACTIONS, REFRESH_TOKEN_COOKIE } = require('../../config/constants');
const { AppError } = require('../../middleware/errorHandler');

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MINUTES = 30;

// ── Helpers ───────────────────────────────────────────────────────────────────

/** SHA-256 hex hash of a string (for storing tokens without exposing raw values). */
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

/** Convert JWT expiry string (e.g. '7d', '15m') to a JS Date. */
const expiryToDate = (expiresIn) => {
  const units = { s: 1, m: 60, h: 3600, d: 86400 };
  const match = /^(\d+)([smhd])$/.exec(expiresIn);
  if (!match) throw new Error(`Invalid expiry format: ${expiresIn}`);
  const ms = parseInt(match[1], 10) * units[match[2]] * 1000;
  return new Date(Date.now() + ms);
};

// ── Service functions ─────────────────────────────────────────────────────────

/**
 * Fetch a user's full profile, assigned roles, and resolved permissions
 * for all organizations they belong to.
 */
const getUserWithRolesAndPermissions = async (userId) => {
  const [users] = await db.execute(
    `SELECT id, email, full_name, phone, is_active, must_change_password,
            failed_login_attempts, locked_until, deleted_at
     FROM users WHERE id = ?`,
    [userId]
  );
  if (!users.length) return null;
  const user = users[0];

  // Fetch all org-role assignments
  const [orgRoles] = await db.execute(
    `SELECT uor.org_id, r.code AS role_code
     FROM user_org_roles uor
     JOIN roles r ON r.id = uor.role_id
     WHERE uor.user_id = ?
       AND (uor.expires_at IS NULL OR uor.expires_at > UTC_TIMESTAMP())`,
    [userId]
  );

  const roleCodes = [...new Set(orgRoles.map((r) => r.role_code))];
  const orgIds    = [...new Set(orgRoles.map((r) => r.org_id))];

  // Resolve permissions from all roles
  let permissions = [];
  if (roleCodes.length) {
    const placeholders = roleCodes.map(() => '?').join(',');
    const [perms] = await db.execute(
      `SELECT DISTINCT p.code
       FROM permissions p
       JOIN role_permissions rp ON rp.permission_id = p.id
       JOIN roles r ON r.id = rp.role_id
       WHERE r.code IN (${placeholders})`,
      roleCodes
    );
    permissions = perms.map((p) => p.code);
  }

  return { ...user, roles: roleCodes, orgIds, permissions };
};

/**
 * Login: validate credentials, enforce lockout, return tokens.
 */
const login = async ({ email, password, ipAddress, userAgent }) => {
  // 1. Find user
  const [rows] = await db.execute(
    `SELECT id, email, full_name, password_hash, is_active,
            must_change_password, failed_login_attempts, locked_until, deleted_at
     FROM users WHERE email = ?`,
    [email]
  );

  const user = rows[0];

  // Always do a dummy compare to prevent timing attacks
  const dummyHash = '$2a$12$invalidhashfortimingnormalization00000000000000000000000';
  const candidateHash = user ? user.password_hash : dummyHash;
  const passwordMatch = await compare(password, candidateHash);

  if (!user || !passwordMatch) {
    // Record failed attempt if user exists
    if (user) {
      const newAttempts = (user.failed_login_attempts || 0) + 1;
      if (newAttempts >= MAX_FAILED_ATTEMPTS) {
        const lockedUntil = new Date(Date.now() + LOCK_DURATION_MINUTES * 60 * 1000);
        await db.execute(
          `UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?`,
          [newAttempts, lockedUntil, user.id]
        );
      } else {
        await db.execute(
          `UPDATE users SET failed_login_attempts = ? WHERE id = ?`,
          [newAttempts, user.id]
        );
      }
    }
    throw new AppError('Invalid email or password.', 401);
  }

  // 2. Account checks
  if (user.deleted_at) {
    throw new AppError('This account has been removed. Contact your administrator.', 403);
  }
  if (!user.is_active) {
    throw new AppError('Your account is inactive. Contact your administrator.', 403);
  }
  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    throw new AppError(
      `Account temporarily locked due to too many failed attempts. Try again after ${LOCK_DURATION_MINUTES} minutes.`,
      403
    );
  }

  // 3. Reset failed attempts on success
  await db.execute(
    `UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = UTC_TIMESTAMP()
     WHERE id = ?`,
    [user.id]
  );

  // 4. Load full profile with roles and permissions
  const fullProfile = await getUserWithRolesAndPermissions(user.id);

  // 5. Build JWT payload
  const jwtPayload = {
    userId:      fullProfile.id,
    email:       fullProfile.email,
    roles:       fullProfile.roles,
    orgIds:      fullProfile.orgIds,
    permissions: fullProfile.permissions,
  };

  const accessToken  = signAccessToken(jwtPayload);
  const refreshToken = signRefreshToken({ userId: fullProfile.id, tokenFamily: uuidv4() });

  // 6. Persist refresh token (hashed)
  const tokenId     = uuidv4();
  const tokenHash   = sha256(refreshToken);
  const expiresAt   = expiryToDate(env.jwt.refreshExpires);

  await db.execute(
    `INSERT INTO refresh_tokens (id, user_id, token_hash, user_agent, ip_address, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [tokenId, fullProfile.id, tokenHash, userAgent || null, ipAddress || null, expiresAt]
  );

  // 7. Audit
  await writeAuditLog({
    action:      AUDIT_ACTIONS.LOGIN,
    tableName:   'users',
    recordId:    fullProfile.id,
    performedBy: fullProfile.id,
    ipAddress,
    description: `User logged in: ${fullProfile.email}`,
  });

  const { password_hash, ...safeProfile } = fullProfile;

  return { accessToken, refreshToken, user: safeProfile };
};

/**
 * Refresh: rotate access token using a valid refresh token.
 */
const refreshAccessToken = async ({ refreshToken, ipAddress }) => {
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError('Invalid or expired refresh token. Please log in again.', 401);
  }

  const tokenHash = sha256(refreshToken);

  const [rows] = await db.execute(
    `SELECT id, user_id, revoked_at, expires_at
     FROM refresh_tokens WHERE token_hash = ?`,
    [tokenHash]
  );

  const stored = rows[0];

  if (!stored || stored.revoked_at || new Date(stored.expires_at) < new Date()) {
    // Potential token reuse — revoke all tokens for this user (family compromise)
    if (stored) {
      await db.execute(
        `UPDATE refresh_tokens SET revoked_at = UTC_TIMESTAMP()
         WHERE user_id = ? AND revoked_at IS NULL`,
        [stored.user_id]
      );
    }
    throw new AppError('Refresh token is no longer valid. Please log in again.', 401);
  }

  // Revoke the used token
  await db.execute(
    `UPDATE refresh_tokens SET revoked_at = UTC_TIMESTAMP() WHERE id = ?`,
    [stored.id]
  );

  // Issue a new pair
  const fullProfile  = await getUserWithRolesAndPermissions(stored.user_id);
  if (!fullProfile || !fullProfile.is_active || fullProfile.deleted_at) {
    throw new AppError('Account is no longer active.', 403);
  }

  const jwtPayload = {
    userId:      fullProfile.id,
    email:       fullProfile.email,
    roles:       fullProfile.roles,
    orgIds:      fullProfile.orgIds,
    permissions: fullProfile.permissions,
  };

  const newAccessToken  = signAccessToken(jwtPayload);
  const newRefreshToken = signRefreshToken({ userId: fullProfile.id, tokenFamily: decoded.tokenFamily });

  const newTokenId   = uuidv4();
  const newTokenHash = sha256(newRefreshToken);
  const expiresAt    = expiryToDate(env.jwt.refreshExpires);

  await db.execute(
    `INSERT INTO refresh_tokens (id, user_id, token_hash, ip_address, expires_at)
     VALUES (?, ?, ?, ?, ?)`,
    [newTokenId, fullProfile.id, newTokenHash, ipAddress || null, expiresAt]
  );

  // Link old token to new one for audit trail
  await db.execute(
    `UPDATE refresh_tokens SET replaced_by = ? WHERE id = ?`,
    [newTokenId, stored.id]
  );

  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
};

/**
 * Logout: revoke the provided refresh token.
 */
const logout = async ({ refreshToken, userId, ipAddress }) => {
  if (refreshToken) {
    const tokenHash = sha256(refreshToken);
    await db.execute(
      `UPDATE refresh_tokens SET revoked_at = UTC_TIMESTAMP()
       WHERE token_hash = ? AND revoked_at IS NULL`,
      [tokenHash]
    );
  }

  if (userId) {
    await writeAuditLog({
      action:      AUDIT_ACTIONS.LOGOUT,
      tableName:   'users',
      recordId:    userId,
      performedBy: userId,
      ipAddress,
      description: 'User logged out.',
    });
  }
};

/**
 * Request a password reset link.
 * Returns void — always responds the same way to prevent email enumeration.
 */
const requestPasswordReset = async ({ email, ipAddress }) => {
  const [rows] = await db.execute(
    `SELECT id FROM users WHERE email = ? AND is_active = TRUE AND deleted_at IS NULL`,
    [email]
  );

  if (!rows.length) return; // silent — do not reveal whether email exists

  const userId = rows[0].id;
  const rawToken  = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256(rawToken);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  // Invalidate any existing unused tokens for this user
  await db.execute(
    `UPDATE password_reset_tokens SET used_at = UTC_TIMESTAMP()
     WHERE user_id = ? AND used_at IS NULL`,
    [userId]
  );

  await db.execute(
    `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, created_ip)
     VALUES (?, ?, ?, ?, ?)`,
    [uuidv4(), userId, tokenHash, expiresAt, ipAddress || null]
  );

  // In a production system, send rawToken via email here.
  // For now, return it so manual testing is possible.
  return rawToken;
};

/**
 * Complete a password reset.
 */
const resetPassword = async ({ token, newPassword, ipAddress }) => {
  const tokenHash = sha256(token);

  const [rows] = await db.execute(
    `SELECT id, user_id, expires_at, used_at
     FROM password_reset_tokens
     WHERE token_hash = ?`,
    [tokenHash]
  );

  const record = rows[0];

  if (!record || record.used_at || new Date(record.expires_at) < new Date()) {
    throw new AppError('This reset link is invalid or has expired.', 400);
  }

  const newHash = await hash(newPassword);

  await db.execute(
    `UPDATE users SET password_hash = ?, must_change_password = FALSE,
                      failed_login_attempts = 0, locked_until = NULL
     WHERE id = ?`,
    [newHash, record.user_id]
  );

  await db.execute(
    `UPDATE password_reset_tokens SET used_at = UTC_TIMESTAMP() WHERE id = ?`,
    [record.id]
  );

  // Revoke all active refresh tokens (force re-login)
  await db.execute(
    `UPDATE refresh_tokens SET revoked_at = UTC_TIMESTAMP()
     WHERE user_id = ? AND revoked_at IS NULL`,
    [record.user_id]
  );

  await writeAuditLog({
    action:      AUDIT_ACTIONS.UPDATE,
    tableName:   'users',
    recordId:    record.user_id,
    performedBy: record.user_id,
    ipAddress,
    description: 'Password reset via email link.',
  });
};

/**
 * Change password (authenticated).
 */
const changePassword = async ({ userId, currentPassword, newPassword, ipAddress }) => {
  const [rows] = await db.execute(
    `SELECT password_hash FROM users WHERE id = ?`,
    [userId]
  );

  if (!rows.length) throw new AppError('User not found.', 404);

  const valid = await compare(currentPassword, rows[0].password_hash);
  if (!valid) throw new AppError('Current password is incorrect.', 400);

  const newHash = await hash(newPassword);

  await db.execute(
    `UPDATE users SET password_hash = ?, must_change_password = FALSE WHERE id = ?`,
    [newHash, userId]
  );

  // Revoke other active sessions
  await db.execute(
    `UPDATE refresh_tokens SET revoked_at = UTC_TIMESTAMP()
     WHERE user_id = ? AND revoked_at IS NULL`,
    [userId]
  );

  await writeAuditLog({
    action:      AUDIT_ACTIONS.UPDATE,
    tableName:   'users',
    recordId:    userId,
    performedBy: userId,
    ipAddress,
    description: 'User changed their own password.',
  });
};

/**
 * Get the authenticated user's public profile.
 */
const getMe = async (userId) => {
  const profile = await getUserWithRolesAndPermissions(userId);
  if (!profile) throw new AppError('User not found.', 404);
  const { password_hash, ...safe } = profile;
  return safe;
};

module.exports = {
  login,
  refreshAccessToken,
  logout,
  requestPasswordReset,
  resetPassword,
  changePassword,
  getMe,
};

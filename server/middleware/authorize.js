/**
 * authorize.js — Permission-based authorization middleware.
 *
 * Usage: router.get('/sensitive', authenticate, authorize('finance:salary:read'), handler)
 *
 * The middleware checks req.user.permissions (populated by the auth service
 * when it signs the access token) for the required permission code.
 */
const { AppError } = require('./errorHandler');

/**
 * Returns middleware that enforces a required permission.
 * @param {string} permission - e.g. 'member:create', 'finance:salary:read'
 */
const authorize = (permission) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }

    const perms = req.user.permissions || [];

    // Super-admin role bypasses permission checks
    if (req.user.roles.includes('super_admin')) {
      return next();
    }

    if (!perms.includes(permission)) {
      return next(
        new AppError(
          `Access denied. Required permission: ${permission}`,
          403
        )
      );
    }

    next();
  };
};

/**
 * Require any one of a list of permissions (OR logic).
 * @param {string[]} permissions
 */
const authorizeAny = (permissions) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }

    if (req.user.roles.includes('super_admin')) return next();

    const perms = req.user.permissions || [];
    const hasAny = permissions.some((p) => perms.includes(p));

    if (!hasAny) {
      return next(
        new AppError(
          `Access denied. One of these permissions is required: ${permissions.join(', ')}`,
          403
        )
      );
    }

    next();
  };
};

module.exports = { authorize, authorizeAny };

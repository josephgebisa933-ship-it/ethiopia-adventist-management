/**
 * orgScope.js — Inject and enforce organizational scope.
 *
 * Super-admins can access all organizations.
 * All other users are restricted to their assigned org IDs.
 *
 * This middleware adds req.orgScope = { orgIds: [...], isSuperAdmin: bool }
 * Service layers MUST filter queries by req.orgScope.orgIds.
 */
const { AppError } = require('./errorHandler');

const orgScope = (req, res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }

  if (req.user.roles.includes('super_admin')) {
    // Super-admin: no org restriction
    req.orgScope = { orgIds: [], isSuperAdmin: true };
  } else {
    if (!req.user.orgIds || req.user.orgIds.length === 0) {
      return next(
        new AppError('Your account has no organizational assignment. Contact an administrator.', 403)
      );
    }
    req.orgScope = { orgIds: req.user.orgIds, isSuperAdmin: false };
  }

  next();
};

module.exports = orgScope;

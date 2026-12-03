const express      = require('express');
const authenticate = require('../../middleware/authenticate');
const orgScope     = require('../../middleware/orgScope');
const { authorize } = require('../../middleware/authorize');
const db           = require('../../config/db');
const { success }  = require('../../utils/responseHelper');

const router = express.Router();
router.use(authenticate, orgScope);

/** GET /api/v1/roles — list all roles */
router.get('/', authorize('role:read'), async (req, res, next) => {
  try {
    const [roles] = await db.execute(
      `SELECT r.id, r.code, r.name, r.description, r.is_system,
              COUNT(rp.permission_id) AS permission_count
       FROM roles r
       LEFT JOIN role_permissions rp ON rp.role_id = r.id
       GROUP BY r.id ORDER BY r.id`
    );
    return success(res, roles, 'Roles loaded.');
  } catch (err) { next(err); }
});

/** GET /api/v1/roles/:id/permissions */
router.get('/:id/permissions', authorize('role:read'), async (req, res, next) => {
  try {
    const [perms] = await db.execute(
      `SELECT p.id, p.code, p.name, p.module, p.is_dangerous
       FROM permissions p
       JOIN role_permissions rp ON rp.permission_id = p.id
       WHERE rp.role_id = ?
       ORDER BY p.module, p.code`,
      [req.params.id]
    );
    return success(res, perms, 'Permissions loaded.');
  } catch (err) { next(err); }
});

/** GET /api/v1/roles/permissions/all — all permissions */
router.get('/permissions/all', authorize('role:read'), async (req, res, next) => {
  try {
    const [perms] = await db.execute(
      `SELECT id, code, name, module, is_dangerous FROM permissions ORDER BY module, code`
    );
    return success(res, perms, 'All permissions loaded.');
  } catch (err) { next(err); }
});

module.exports = router;

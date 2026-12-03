/**
 * users.routes.js — User management routes.
 */
const express      = require('express');
const authenticate = require('../../middleware/authenticate');
const orgScope     = require('../../middleware/orgScope');
const validate     = require('../../middleware/validate');
const { authorize } = require('../../middleware/authorize');
const controller   = require('./users.controller');
const {
  createUserValidators,
  updateUserValidators,
  listUsersValidators,
} = require('./users.validators');

const router = express.Router();

// All user routes require authentication + org scope
router.use(authenticate, orgScope);

router.get('/',    listUsersValidators, validate, authorize('user:read'),       controller.listUsers);
router.post('/',   createUserValidators, validate, authorize('user:create'),    controller.createUser);
router.get('/:id', authorize('user:read'),                                      controller.getUser);
router.patch('/:id', updateUserValidators, validate, authorize('user:update'),  controller.updateUser);
router.delete('/:id', authorize('user:deactivate'),                             controller.deactivateUser);
router.post('/:id/assign-role', authorize('user:assign_role'),                  controller.assignRole);

module.exports = router;

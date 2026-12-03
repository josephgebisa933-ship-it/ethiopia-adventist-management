/**
 * users.controller.js — Request handlers for user management.
 */
const usersService = require('./users.service');
const { success } = require('../../utils/responseHelper');
const { DEFAULT_PAGE_SIZE } = require('../../config/constants');

// GET /api/v1/users
const listUsers = async (req, res, next) => {
  try {
    const page  = parseInt(req.query.page, 10)  || 1;
    const limit = parseInt(req.query.limit, 10) || DEFAULT_PAGE_SIZE;
    const search = req.query.search?.trim() || null;

    const result = await usersService.listUsers({
      orgScope: req.orgScope,
      search,
      page,
      limit,
    });

    return success(res, {
      users:      result.rows,
      pagination: { total: result.total, page: result.page, limit: result.limit },
    }, 'Users loaded.');
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/users/:id
const getUser = async (req, res, next) => {
  try {
    const user = await usersService.getUserById(req.params.id, req.orgScope);
    return success(res, user, 'User loaded.');
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/users
const createUser = async (req, res, next) => {
  try {
    const { email, full_name, phone, password } = req.body;
    const user = await usersService.createUser({
      email, full_name, phone, password,
      performedBy: req.user.userId,
      ipAddress:   req.ip,
    });
    return success(res, user, 'User created successfully.', 201);
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/users/:id
const updateUser = async (req, res, next) => {
  try {
    const user = await usersService.updateUser({
      userId:      req.params.id,
      updates:     req.body,
      performedBy: req.user.userId,
      ipAddress:   req.ip,
      orgScope:    req.orgScope,
    });
    return success(res, user, 'User updated successfully.');
  } catch (err) {
    next(err);
  }
};

// DELETE /api/v1/users/:id  (soft deactivation)
const deactivateUser = async (req, res, next) => {
  try {
    await usersService.deactivateUser({
      userId:      req.params.id,
      performedBy: req.user.userId,
      ipAddress:   req.ip,
      orgScope:    req.orgScope,
    });
    return success(res, null, 'User deactivated successfully.');
  } catch (err) {
    next(err);
  }
};

// POST /api/v1/users/:id/assign-role
const assignRole = async (req, res, next) => {
  try {
    const { orgId, roleId } = req.body;
    await usersService.assignRole({
      userId:      req.params.id,
      orgId,
      roleId,
      performedBy: req.user.userId,
      ipAddress:   req.ip,
    });
    return success(res, null, 'Role assigned successfully.');
  } catch (err) {
    next(err);
  }
};

module.exports = { listUsers, getUser, createUser, updateUser, deactivateUser, assignRole };

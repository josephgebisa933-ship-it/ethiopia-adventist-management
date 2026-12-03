const service = require('./members.service');
const { success } = require('../../utils/responseHelper');

const listMembers = async (req, res, next) => {
  try {
    const { page, limit, search, org_id, status, gender } = req.query;
    const result = await service.listMembers({ orgScope: req.orgScope, search, org_id, status, gender, page: page||1, limit: limit||25 });
    return success(res, { members: result.rows, pagination: { total: result.total, page: result.page, limit: result.limit } }, 'Members loaded.');
  } catch (err) { next(err); }
};

const getMember = async (req, res, next) => {
  try {
    const member = await service.getMemberById(req.params.id, req.orgScope);
    return success(res, member, 'Member loaded.');
  } catch (err) { next(err); }
};

const registerMember = async (req, res, next) => {
  try {
    const member = await service.registerMember({ ...req.body, performedBy: req.user.userId, ipAddress: req.ip });
    return success(res, member, 'Member registered successfully. Pending approval.', 201);
  } catch (err) { next(err); }
};

const updateMember = async (req, res, next) => {
  try {
    const member = await service.updateMember({ id: req.params.id, updates: req.body, performedBy: req.user.userId, ipAddress: req.ip, orgScope: req.orgScope });
    return success(res, member, 'Member updated successfully.');
  } catch (err) { next(err); }
};

const approveMembership = async (req, res, next) => {
  try {
    const member = await service.approveMembership({ id: req.params.id, performedBy: req.user.userId, ipAddress: req.ip, orgScope: req.orgScope });
    return success(res, member, 'Membership approved successfully.');
  } catch (err) { next(err); }
};

const changeStatus = async (req, res, next) => {
  try {
    const member = await service.changeMemberStatus({ id: req.params.id, ...req.body, performedBy: req.user.userId, ipAddress: req.ip, orgScope: req.orgScope });
    return success(res, member, 'Member status updated.');
  } catch (err) { next(err); }
};

const requestTransfer = async (req, res, next) => {
  try {
    const transfer = await service.requestTransfer({ ...req.body, performedBy: req.user.userId, ipAddress: req.ip, orgScope: req.orgScope });
    return success(res, transfer, 'Transfer request submitted successfully.', 201);
  } catch (err) { next(err); }
};

const listTransfers = async (req, res, next) => {
  try {
    const result = await service.listTransfers({ orgScope: req.orgScope, status: req.query.status, page: req.query.page||1, limit: req.query.limit||25 });
    return success(res, { transfers: result.rows, pagination: { total: result.total, page: result.page, limit: result.limit } }, 'Transfers loaded.');
  } catch (err) { next(err); }
};

const reviewTransfer = async (req, res, next) => {
  try {
    const transfer = await service.reviewTransfer({ transfer_id: req.params.id, ...req.body, performedBy: req.user.userId, ipAddress: req.ip, orgScope: req.orgScope });
    return success(res, transfer, `Transfer ${req.body.action} successfully.`);
  } catch (err) { next(err); }
};

const getMemberStats = async (req, res, next) => {
  try {
    const stats = await service.getMemberStats(req.orgScope);
    return success(res, stats, 'Stats loaded.');
  } catch (err) { next(err); }
};

module.exports = { listMembers, getMember, registerMember, updateMember, approveMembership, changeStatus, requestTransfer, listTransfers, reviewTransfer, getMemberStats };

const service = require('./organizations.service');
const { success } = require('../../utils/responseHelper');

const listOrganizations = async (req, res, next) => {
  try {
    const { page, limit, search, org_type_id, parent_org_id, status } = req.query;
    const result = await service.listOrganizations({
      orgScope: req.orgScope, search, org_type_id, parent_org_id, status,
      page: page || 1, limit: limit || 25,
    });
    return success(res, {
      organizations: result.rows,
      pagination: { total: result.total, page: result.page, limit: result.limit },
    }, 'Organizations loaded.');
  } catch (err) { next(err); }
};

const getOrganization = async (req, res, next) => {
  try {
    const org = await service.getOrganizationById(req.params.id, req.orgScope);
    return success(res, org, 'Organization loaded.');
  } catch (err) { next(err); }
};

const getOrgTypes = async (req, res, next) => {
  try {
    const types = await service.getOrgTypes();
    return success(res, types, 'Organization types loaded.');
  } catch (err) { next(err); }
};

const getDropdown = async (req, res, next) => {
  try {
    const list = await service.getOrganizationsDropdown(req.orgScope);
    return success(res, list, 'Organizations loaded.');
  } catch (err) { next(err); }
};

const createOrganization = async (req, res, next) => {
  try {
    const org = await service.createOrganization({
      ...req.body, performedBy: req.user.userId, ipAddress: req.ip,
    });
    return success(res, org, 'Organization created successfully.', 201);
  } catch (err) { next(err); }
};

const updateOrganization = async (req, res, next) => {
  try {
    const org = await service.updateOrganization({
      id: req.params.id, updates: req.body,
      performedBy: req.user.userId, ipAddress: req.ip, orgScope: req.orgScope,
    });
    return success(res, org, 'Organization updated successfully.');
  } catch (err) { next(err); }
};

const archiveOrganization = async (req, res, next) => {
  try {
    await service.archiveOrganization({
      id: req.params.id, performedBy: req.user.userId,
      ipAddress: req.ip, orgScope: req.orgScope,
    });
    return success(res, null, 'Organization archived successfully.');
  } catch (err) { next(err); }
};

const setAdministrator = async (req, res, next) => {
  try {
    await service.setAdministrator({
      orgId: req.params.id, userId: req.body.user_id,
      performedBy: req.user.userId, ipAddress: req.ip, orgScope: req.orgScope,
    });
    return success(res, null, 'Administrator assigned successfully.');
  } catch (err) { next(err); }
};

module.exports = {
  listOrganizations, getOrganization, getOrgTypes, getDropdown,
  createOrganization, updateOrganization, archiveOrganization, setAdministrator,
};

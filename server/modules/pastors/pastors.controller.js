const service = require('./pastors.service');
const { success } = require('../../utils/responseHelper');

const listPastors = async (req, res, next) => {
  try {
    const { page, limit, search, org_id, status, ordination } = req.query;
    const result = await service.listPastors({
      orgScope: req.orgScope, search, org_id, status, ordination,
      page: page || 1, limit: limit || 25,
    });
    return success(res, {
      pastors: result.rows,
      pagination: { total: result.total, page: result.page, limit: result.limit },
    }, 'Pastors loaded.');
  } catch (err) { next(err); }
};

const getPastor = async (req, res, next) => {
  try {
    const pastor = await service.getPastorById(req.params.id, req.orgScope);
    return success(res, pastor, 'Pastor loaded.');
  } catch (err) { next(err); }
};

const createPastor = async (req, res, next) => {
  try {
    const pastor = await service.createPastor({ ...req.body, performedBy: req.user.userId, ipAddress: req.ip });
    return success(res, pastor, 'Pastor registered successfully.', 201);
  } catch (err) { next(err); }
};

const updatePastor = async (req, res, next) => {
  try {
    const pastor = await service.updatePastor({
      id: req.params.id, updates: req.body,
      performedBy: req.user.userId, ipAddress: req.ip, orgScope: req.orgScope,
    });
    return success(res, pastor, 'Pastor updated successfully.');
  } catch (err) { next(err); }
};

const getPastorStats = async (req, res, next) => {
  try {
    const stats = await service.getPastorStats(req.orgScope);
    return success(res, stats, 'Stats loaded.');
  } catch (err) { next(err); }
};

const listApplications = async (req, res, next) => {
  try {
    const { page, limit, status, org_id, search } = req.query;
    const result = await service.listApplications({
      orgScope: req.orgScope, status, org_id, search, page: page || 1, limit: limit || 25,
    });
    return success(res, {
      applications: result.rows,
      pagination: { total: result.total, page: result.page, limit: result.limit },
    }, 'Applications loaded.');
  } catch (err) { next(err); }
};

const createApplication = async (req, res, next) => {
  try {
    const app = await service.createApplication({
      ...req.body, performedBy: req.user.userId, ipAddress: req.ip,
    });
    return success(res, app, 'Application submitted successfully.', 201);
  } catch (err) { next(err); }
};

const reviewApplication = async (req, res, next) => {
  try {
    const app = await service.reviewApplication({
      id: req.params.id, ...req.body,
      performedBy: req.user.userId, ipAddress: req.ip, orgScope: req.orgScope,
    });
    return success(res, app, `Application moved to "${req.body.status}".`);
  } catch (err) { next(err); }
};

const listEmployments = async (req, res, next) => {
  try {
    const { page, limit, org_id, pastor_id, status } = req.query;
    const result = await service.listEmployments({
      orgScope: req.orgScope, org_id, pastor_id, status, page: page || 1, limit: limit || 25,
    });
    return success(res, {
      employments: result.rows,
      pagination: { total: result.total, page: result.page, limit: result.limit },
    }, 'Employments loaded.');
  } catch (err) { next(err); }
};

const createEmployment = async (req, res, next) => {
  try {
    const emp = await service.createEmployment({
      ...req.body, performedBy: req.user.userId, ipAddress: req.ip, orgScope: req.orgScope,
    });
    return success(res, emp, 'Employment created successfully.', 201);
  } catch (err) { next(err); }
};

const endEmployment = async (req, res, next) => {
  try {
    const emp = await service.endEmployment({
      id: req.params.id, ...req.body,
      performedBy: req.user.userId, ipAddress: req.ip, orgScope: req.orgScope,
    });
    return success(res, emp, 'Employment ended successfully.');
  } catch (err) { next(err); }
};

module.exports = {
  listPastors, getPastor, createPastor, updatePastor, getPastorStats,
  listApplications, createApplication, reviewApplication,
  listEmployments, createEmployment, endEmployment,
};

const service = require('./finance.service');
const { success } = require('../../utils/responseHelper');

const getStats = async (req, res, next) => {
  try {
    const stats = await service.getFinanceStats(req.orgScope, req.query.year, req.query.month);
    return success(res, stats, 'Finance stats loaded.');
  } catch (err) { next(err); }
};

const listTransactions = async (req, res, next) => {
  try {
    const { page, limit, org_id, type, status, category_id, from, to, search } = req.query;
    const result = await service.listTransactions({
      orgScope: req.orgScope, org_id, type, status, category_id, from, to, search,
      page: page || 1, limit: limit || 25,
    });
    return success(res, {
      transactions: result.rows,
      pagination: { total: result.total, page: result.page, limit: result.limit },
    }, 'Transactions loaded.');
  } catch (err) { next(err); }
};

const createTransaction = async (req, res, next) => {
  try {
    const tx = await service.createTransaction({
      ...req.body, performedBy: req.user.userId, ipAddress: req.ip, orgScope: req.orgScope,
    });
    return success(res, tx, 'Transaction recorded. Pending approval.', 201);
  } catch (err) { next(err); }
};

const updateTransaction = async (req, res, next) => {
  try {
    const tx = await service.updateTransaction({
      id: req.params.id, updates: req.body,
      performedBy: req.user.userId, ipAddress: req.ip, orgScope: req.orgScope,
    });
    return success(res, tx, 'Transaction updated.');
  } catch (err) { next(err); }
};

const reviewTransaction = async (req, res, next) => {
  try {
    const tx = await service.reviewTransaction({
      id: req.params.id, action: req.body.action, rejection_reason: req.body.rejection_reason,
      performedBy: req.user.userId, ipAddress: req.ip, orgScope: req.orgScope,
    });
    return success(res, tx, `Transaction ${req.body.action}.`);
  } catch (err) { next(err); }
};

const listCategories = async (req, res, next) => {
  try {
    const cats = await service.listCategories(req.orgScope);
    return success(res, cats, 'Categories loaded.');
  } catch (err) { next(err); }
};

const createCategory = async (req, res, next) => {
  try {
    const cat = await service.createCategory({
      ...req.body, performedBy: req.user.userId, ipAddress: req.ip, orgScope: req.orgScope,
    });
    return success(res, cat, 'Category created.', 201);
  } catch (err) { next(err); }
};

const listBudgets = async (req, res, next) => {
  try {
    const result = await service.listBudgets({
      orgScope: req.orgScope, org_id: req.query.org_id, year: req.query.year,
    });
    return success(res, result, 'Budgets loaded.');
  } catch (err) { next(err); }
};

const upsertBudget = async (req, res, next) => {
  try {
    const budget = await service.upsertBudget({
      ...req.body, performedBy: req.user.userId, ipAddress: req.ip, orgScope: req.orgScope,
    });
    return success(res, budget, 'Budget saved.');
  } catch (err) { next(err); }
};

module.exports = {
  getStats, listTransactions, createTransaction, updateTransaction, reviewTransaction,
  listCategories, createCategory, listBudgets, upsertBudget,
};

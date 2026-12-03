const express       = require('express');
const authenticate   = require('../../middleware/authenticate');
const orgScope      = require('../../middleware/orgScope');
const validate      = require('../../middleware/validate');
const { authorize } = require('../../middleware/authorize');
const ctrl = require('./finance.controller');
const {
  transactionValidators, updateTransactionValidators, reviewTransactionValidators,
  listTransactionsValidators, categoryValidators, budgetValidators, listBudgetsValidators,
} = require('./finance.validators');

const router = express.Router();
router.use(authenticate, orgScope);

// Summary
router.get('/stats',      authorize('finance:read'), ctrl.getStats);

// Categories
router.get('/categories',  authorize('finance:read'),    ctrl.listCategories);
router.post('/categories', categoryValidators, validate, authorize('finance:create'), ctrl.createCategory);

// Budgets
router.get('/budgets',   listBudgetsValidators, validate, authorize('finance:read'),   ctrl.listBudgets);
router.post('/budgets',  budgetValidators,      validate, authorize('finance:budget'), ctrl.upsertBudget);

// Transactions
router.get('/',                listTransactionsValidators, validate, authorize('finance:read'),    ctrl.listTransactions);
router.post('/',               transactionValidators,      validate, authorize('finance:create'),  ctrl.createTransaction);
router.patch('/:id',           updateTransactionValidators, validate, authorize('finance:update'), ctrl.updateTransaction);
router.patch('/:id/review',    reviewTransactionValidators, validate, authorize('finance:approve'), ctrl.reviewTransaction);

module.exports = router;

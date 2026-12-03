const { body, query } = require('express-validator');

const transactionValidators = [
  body('org_id').notEmpty().withMessage('Organization is required.').isUUID(),
  body('type').notEmpty().withMessage('Type is required.').isIn(['income', 'expense']),
  body('category_id').optional({ checkFalsy: true }).isUUID(),
  body('amount').notEmpty().withMessage('Amount is required.')
    .isFloat({ min: 0.01, max: 9999999999.99 }).toFloat()
    .withMessage('Amount must be a positive number.'),
  body('transaction_date').notEmpty().withMessage('Transaction date is required.').isISO8601(),
  body('method').optional({ checkFalsy: true })
    .isIn(['cash', 'bank', 'mobile', 'cheque', 'other']),
  body('reference_no').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('description').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
];

const updateTransactionValidators = [
  body('category_id').optional({ checkFalsy: true }).isUUID(),
  body('amount').optional().isFloat({ min: 0.01, max: 9999999999.99 }).toFloat(),
  body('transaction_date').optional().isISO8601(),
  body('method').optional({ checkFalsy: true }).isIn(['cash', 'bank', 'mobile', 'cheque', 'other']),
  body('reference_no').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('description').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
];

const reviewTransactionValidators = [
  body('action').notEmpty().withMessage('Action is required.').isIn(['approved', 'rejected']),
  body('rejection_reason').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
];

const listTransactionsValidators = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 200 }).toInt(),
  query('org_id').optional().isUUID(),
  query('type').optional().isIn(['income', 'expense']),
  query('status').optional().isIn(['pending', 'approved', 'rejected', 'all']),
  query('category_id').optional().isUUID(),
  query('from').optional({ checkFalsy: true }).isISO8601(),
  query('to').optional({ checkFalsy: true }).isISO8601(),
  query('search').optional().trim().isLength({ max: 100 }),
];

const categoryValidators = [
  body('code').trim().notEmpty().withMessage('Code is required.').isLength({ max: 30 })
    .matches(/^[A-Z0-9_]+$/).withMessage('Code must be uppercase letters, numbers, underscores.'),
  body('name').trim().notEmpty().withMessage('Name is required.').isLength({ max: 150 }),
  body('type').notEmpty().withMessage('Type is required.').isIn(['income', 'expense']),
  body('org_id').optional({ checkFalsy: true }).isUUID(),
];

const budgetValidators = [
  body('org_id').notEmpty().withMessage('Organization is required.').isUUID(),
  body('category_id').notEmpty().withMessage('Category is required.').isUUID(),
  body('budget_year').notEmpty().withMessage('Budget year is required.').isInt({ min: 2000, max: 2200 }).toInt(),
  body('planned_amount').notEmpty().withMessage('Planned amount is required.')
    .isFloat({ min: 0 }).toFloat(),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
];

const listBudgetsValidators = [
  query('org_id').optional().isUUID(),
  query('year').optional({ checkFalsy: true }).isInt({ min: 2000, max: 2200 }).toInt(),
];

module.exports = {
  transactionValidators, updateTransactionValidators, reviewTransactionValidators,
  listTransactionsValidators, categoryValidators, budgetValidators, listBudgetsValidators,
};

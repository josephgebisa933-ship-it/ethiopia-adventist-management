/**
 * finance.service.js — income/expense transactions, categories, budgets.
 *
 * Controls:
 * - Transactions are recorded (pending) and require approval to count.
 * - Only pending transactions can be edited or reviewed.
 * - Approvers cannot approve their own entries.
 * - All queries org-scoped; approvals require scope over the org.
 */
const { v4: uuidv4 } = require('uuid');
const db  = require('../../config/db');
const { writeAuditLog } = require('../../middleware/auditLogger');
const { AUDIT_ACTIONS, DEFAULT_PAGE_SIZE } = require('../../config/constants');
const { AppError } = require('../../middleware/errorHandler');

// ── Scope helpers ─────────────────────────────────────────────────────────────

const inScope = (orgScope, orgId) =>
  orgScope.isSuperAdmin || (orgScope.orgIds || []).includes(orgId);

const scopeClause = (orgScope, column = 't.org_id') => {
  if (orgScope.isSuperAdmin) return { clause: '', params: [] };
  if (!orgScope.orgIds?.length) return { clause: 'AND 1=0', params: [] };
  const ph = orgScope.orgIds.map(() => '?').join(',');
  return { clause: `AND ${column} IN (${ph})`, params: orgScope.orgIds };
};

// ── Transactions ──────────────────────────────────────────────────────────────

const listTransactions = async ({
  orgScope, org_id, type, status, category_id, from, to, search,
  page = 1, limit = DEFAULT_PAGE_SIZE,
}) => {
  const offset = (page - 1) * limit;

  let where = `t.id IS NOT NULL`;
  const params = [];

  if (!orgScope.isSuperAdmin) {
    if (!orgScope.orgIds?.length) return { rows: [], total: 0, page, limit };
    const ph = orgScope.orgIds.map(() => '?').join(',');
    where += ` AND t.org_id IN (${ph})`;
    params.push(...orgScope.orgIds);
  }
  if (org_id)      { where += ` AND t.org_id = ?`; params.push(org_id); }
  if (type)        { where += ` AND t.type = ?`; params.push(type); }
  if (status && status !== 'all') { where += ` AND t.status = ?`; params.push(status); }
  if (category_id) { where += ` AND t.category_id = ?`; params.push(category_id); }
  if (from)       { where += ` AND t.transaction_date >= ?`; params.push(from); }
  if (to)         { where += ` AND t.transaction_date <= ?`; params.push(to); }
  if (search) {
    where += ` AND (t.reference_no LIKE ? OR t.description LIKE ? OR c.name LIKE ?)`;
    const q = `%${search}%`;
    params.push(q, q, q);
  }

  const [[{ total }]] = await db.execute(
    `SELECT COUNT(*) AS total
     FROM finance_transactions t
     LEFT JOIN finance_categories c ON c.id = t.category_id
     WHERE ${where}`,
    params
  );

  const [rows] = await db.execute(
    `SELECT t.*, c.name AS category_name, c.code AS category_code,
            o.name AS org_name, o.id AS org_id,
            u1.full_name AS recorded_by_name, u2.full_name AS approved_by_name
     FROM finance_transactions t
     JOIN organizations o ON o.id = t.org_id
     LEFT JOIN finance_categories c ON c.id = t.category_id
     LEFT JOIN users u1 ON u1.id = t.recorded_by
     LEFT JOIN users u2 ON u2.id = t.approved_by
     WHERE ${where}
     ORDER BY t.transaction_date DESC, t.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total, page, limit };
};

const getTransactionById = async (id) => {
  const [[tx]] = await db.execute(
    `SELECT t.*, c.name AS category_name, o.name AS org_name,
            u1.full_name AS recorded_by_name, u2.full_name AS approved_by_name
     FROM finance_transactions t
     JOIN organizations o ON o.id = t.org_id
     LEFT JOIN finance_categories c ON c.id = t.category_id
     LEFT JOIN users u1 ON u1.id = t.recorded_by
     LEFT JOIN users u2 ON u2.id = t.approved_by
     WHERE t.id = ?`,
    [id]
  );
  if (!tx) throw new AppError('Transaction not found.', 404);
  return tx;
};

const createTransaction = async (payload) => {
  const {
    org_id, category_id, type, amount, transaction_date, method,
    reference_no, description, performedBy, ipAddress, orgScope,
  } = payload;

  if (!inScope(orgScope, org_id)) {
    throw new AppError('You can only record transactions for organizations in your scope.', 403);
  }

  const [[org]] = await db.execute(
    `SELECT id, name FROM organizations WHERE id = ? AND deleted_at IS NULL`, [org_id]
  );
  if (!org) throw new AppError('Organization not found.', 404);

  if (category_id) {
    const [[cat]] = await db.execute(
      `SELECT id FROM finance_categories WHERE id = ? AND (org_id IS NULL OR org_id = ?)`,
      [category_id, org_id]
    );
    if (!cat) throw new AppError('Category not found for this organization.', 404);
  }

  const id = uuidv4();
  await db.execute(
    `INSERT INTO finance_transactions
       (id, org_id, category_id, type, amount, transaction_date, method,
        reference_no, description, status, recorded_by)
     VALUES (?,?,?,?,?,?,?,?,?,'pending',?)`,
    [
      id, org_id, category_id || null, type, amount, transaction_date,
      method || 'cash', reference_no || null, description || null, performedBy,
    ]
  );

  await writeAuditLog({
    action: AUDIT_ACTIONS.CREATE, tableName: 'finance_transactions',
    recordId: id, performedBy, ipAddress,
    newData: { org_id, type, amount, transaction_date },
    description: `Recorded ${type} of ${amount} ETB for ${org.name}`,
  });

  return getTransactionById(id);
};

const updateTransaction = async ({ id, updates, performedBy, ipAddress, orgScope }) => {
  const tx = await getTransactionById(id);

  if (tx.recorded_by !== performedBy && !orgScope.isSuperAdmin) {
    throw new AppError('Only the user who recorded this transaction (or a super-admin) can edit it.', 403);
  }
  if (tx.status !== 'pending') {
    throw new AppError(`Only pending transactions can be edited. This one is ${tx.status}.`, 400);
  }

  const fields = ['category_id', 'amount', 'transaction_date', 'method', 'reference_no', 'description'];
  const setClauses = [];
  const params = [];
  for (const f of fields) {
    if (updates[f] !== undefined) { setClauses.push(`${f} = ?`); params.push(updates[f] === '' ? null : updates[f]); }
  }
  if (setClauses.length) {
    params.push(id);
    await db.execute(
      `UPDATE finance_transactions SET ${setClauses.join(', ')} WHERE id = ?`,
      params
    );
  }

  await writeAuditLog({
    action: AUDIT_ACTIONS.UPDATE, tableName: 'finance_transactions',
    recordId: id, performedBy, ipAddress,
    description: `Edited pending finance transaction ${id}`,
  });

  return getTransactionById(id);
};

const reviewTransaction = async ({ id, action, rejection_reason, performedBy, ipAddress, orgScope }) => {
  const tx = await getTransactionById(id);

  if (!inScope(orgScope, tx.org_id)) {
    throw new AppError('This transaction belongs to an organization outside your scope.', 403);
  }
  if (tx.status !== 'pending') {
    throw new AppError(`This transaction is already ${tx.status}.`, 400);
  }
  if (tx.recorded_by === performedBy) {
    throw new AppError('You cannot approve a transaction you recorded yourself.', 403);
  }
  if (action === 'rejected' && !rejection_reason) {
    throw new AppError('A rejection reason is required.', 400);
  }

  await db.execute(
    `UPDATE finance_transactions
     SET status = ?, rejection_reason = ?, approved_by = ?, approved_at = UTC_TIMESTAMP()
     WHERE id = ?`,
    [action, action === 'rejected' ? rejection_reason : null, performedBy, id]
  );

  await writeAuditLog({
    action: action === 'approved' ? AUDIT_ACTIONS.APPROVE : AUDIT_ACTIONS.REJECT,
    tableName: 'finance_transactions', recordId: id, performedBy, ipAddress,
    description: `Finance transaction ${id} ${action} (${tx.amount} ETB, ${tx.org_name})`,
  });

  return getTransactionById(id);
};

// ── Categories ────────────────────────────────────────────────────────────────

const listCategories = async (orgScope) => {
  let where = `org_id IS NULL`;
  const params = [];
  if (!orgScope.isSuperAdmin && orgScope.orgIds?.length) {
    const ph = orgScope.orgIds.map(() => '?').join(',');
    where += ` OR org_id IN (${ph})`;
    params.push(...orgScope.orgIds);
  }
  const [rows] = await db.execute(
    `SELECT * FROM finance_categories WHERE ${where} ORDER BY type, name`,
    params
  );
  return rows;
};

const createCategory = async ({ code, name, type, org_id, performedBy, ipAddress, orgScope }) => {
  if (org_id && !inScope(orgScope, org_id)) {
    throw new AppError('You can only create categories for organizations in your scope.', 403);
  }

  const [[dup]] = await db.execute(
    `SELECT id FROM finance_categories WHERE code = ? AND org_id ${org_id ? '= ?' : 'IS NULL'}`,
    org_id ? [code, org_id] : [code]
  );
  if (dup) throw new AppError('A category with this code already exists.', 409);

  const id = uuidv4();
  await db.execute(
    `INSERT INTO finance_categories (id, org_id, code, name, type, is_system, created_by)
     VALUES (?,?,?,?,?,0,?)`,
    [id, org_id || null, code, name, type, performedBy]
  );

  await writeAuditLog({
    action: AUDIT_ACTIONS.CREATE, tableName: 'finance_categories',
    recordId: id, performedBy, ipAddress,
    description: `Created finance category ${code} (${type})`,
  });

  return (await db.execute(`SELECT * FROM finance_categories WHERE id = ?`, [id]))[0][0];
};

// ── Budgets ───────────────────────────────────────────────────────────────────

const listBudgets = async ({ orgScope, org_id, year }) => {
  const currentYear = year || new Date().getFullYear();
  let where = `b.budget_year = ?`;
  const params = [currentYear];

  if (!orgScope.isSuperAdmin) {
    if (!orgScope.orgIds?.length) return { year: currentYear, budgets: [] };
    const ph = orgScope.orgIds.map(() => '?').join(',');
    where += ` AND b.org_id IN (${ph})`;
    params.push(...orgScope.orgIds);
  }
  if (org_id) { where += ` AND b.org_id = ?`; params.push(org_id); }

  const [rows] = await db.execute(
    `SELECT b.*, c.name AS category_name, c.type AS category_type,
            o.name AS org_name,
            COALESCE((
              SELECT SUM(t.amount) FROM finance_transactions t
              WHERE t.org_id = b.org_id AND t.category_id = b.category_id
                AND t.status = 'approved'
                AND YEAR(t.transaction_date) = b.budget_year
                AND t.type = c.type
            ), 0) AS actual_amount
     FROM finance_budgets b
     JOIN finance_categories c ON c.id = b.category_id
     JOIN organizations o ON o.id = b.org_id
     WHERE ${where}
     ORDER BY c.type, c.name`,
    params
  );

  return { year: currentYear, budgets: rows };
};

const upsertBudget = async ({ org_id, category_id, budget_year, planned_amount, notes, performedBy, ipAddress, orgScope }) => {
  if (!inScope(orgScope, org_id)) {
    throw new AppError('You can only manage budgets for organizations in your scope.', 403);
  }

  await db.execute(
    `INSERT INTO finance_budgets (id, org_id, category_id, budget_year, planned_amount, notes, created_by)
     VALUES (?,?,?,?,?,?,?)
     ON DUPLICATE KEY UPDATE planned_amount = VALUES(planned_amount), notes = VALUES(notes)`,
    [uuidv4(), org_id, category_id, budget_year, planned_amount, notes || null, performedBy]
  );

  await writeAuditLog({
    action: AUDIT_ACTIONS.UPDATE, tableName: 'finance_budgets',
    performedBy, ipAddress,
    description: `Budget set: org=${org_id} cat=${category_id} year=${budget_year} amount=${planned_amount}`,
  });

  const [[budget]] = await db.execute(
    `SELECT b.*, c.name AS category_name, o.name AS org_name
     FROM finance_budgets b
     JOIN finance_categories c ON c.id = b.category_id
     JOIN organizations o ON o.id = b.org_id
     WHERE b.org_id = ? AND b.category_id = ? AND b.budget_year = ?`,
    [org_id, category_id, budget_year]
  );
  return budget;
};

// ── Stats / summary ───────────────────────────────────────────────────────────

const getFinanceStats = async (orgScope, year, month) => {
  const now = new Date();
  const y = year || now.getFullYear();
  const m = month || null; // null = full year

  let dateClause = `YEAR(t.transaction_date) = ?`;
  const params = [y];
  if (m) { dateClause += ` AND MONTH(t.transaction_date) = ?`; params.push(m); }

  let orgClause = '';
  if (!orgScope.isSuperAdmin) {
    if (!orgScope.orgIds?.length) {
      return { year: y, month: m, income: 0, expense: 0, net: 0,
        pending: 0, approved: 0, by_category: [], monthly: [] };
    }
    const ph = orgScope.orgIds.map(() => '?').join(',');
    orgClause = ` AND t.org_id IN (${ph})`;
    params.push(...orgScope.orgIds);
  }

  const [[totals]] = await db.execute(
    `SELECT
       COALESCE(SUM(CASE WHEN t.type = 'income'  AND t.status = 'approved' THEN t.amount END), 0) AS income,
       COALESCE(SUM(CASE WHEN t.type = 'expense' AND t.status = 'approved' THEN t.amount END), 0) AS expense,
       COALESCE(SUM(t.status = 'pending'),  0) AS pending,
       COALESCE(SUM(t.status = 'approved'), 0) AS approved
     FROM finance_transactions t
     WHERE ${dateClause}${orgClause}`,
    params
  );

  const [byCategory] = await db.execute(
    `SELECT c.name, c.type, COALESCE(SUM(t.amount), 0) AS total
     FROM finance_transactions t
     JOIN finance_categories c ON c.id = t.category_id
     WHERE t.status = 'approved' AND ${dateClause}${orgClause}
     GROUP BY c.id, c.name, c.type
     ORDER BY total DESC
     LIMIT 12`,
    params
  );

  const [monthly] = await db.execute(
    `SELECT MONTH(t.transaction_date) AS month,
            COALESCE(SUM(CASE WHEN t.type = 'income'  AND t.status = 'approved' THEN t.amount END), 0) AS income,
            COALESCE(SUM(CASE WHEN t.type = 'expense' AND t.status = 'approved' THEN t.amount END), 0) AS expense
     FROM finance_transactions t
     WHERE YEAR(t.transaction_date) = ?${orgClause}
     GROUP BY MONTH(t.transaction_date)
     ORDER BY month`,
    [y, ...(orgScope.isSuperAdmin ? [] : orgScope.orgIds || [])]
  );

  return {
    year: y, month: m,
    income: Number(totals.income) || 0,
    expense: Number(totals.expense) || 0,
    net: (Number(totals.income) || 0) - (Number(totals.expense) || 0),
    pending: Number(totals.pending) || 0,
    approved: Number(totals.approved) || 0,
    by_category: byCategory.map(r => ({ ...r, total: Number(r.total) })),
    monthly: monthly.map(r => ({ ...r, income: Number(r.income), expense: Number(r.expense) })),
  };
};

module.exports = {
  listTransactions, getTransactionById, createTransaction, updateTransaction, reviewTransaction,
  listCategories, createCategory,
  listBudgets, upsertBudget,
  getFinanceStats,
};

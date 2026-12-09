const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { toCents, centsToDecimal } = require('../utils/money');
const { isValidIsoDate, formatDateOnly } = require('../utils/date');

const ALLOWED_EVENT_TYPES = new Set(['ALL', 'LOAN', 'REPAYMENT']);
const ALLOWED_LOAN_TYPES = new Set(['LENT', 'BORROWED']);
const ALLOWED_STATUSES = new Set(['ACTIVE', 'PARTIAL', 'SETTLED', 'OVERDUE']);

function buildTransactionFilters(userId, query) {
  const outerConditions = ['t.user_id = ?'];
  const params = [userId, userId, userId];

  const eventType = String(query.eventType || 'ALL').trim().toUpperCase();
  if (!ALLOWED_EVENT_TYPES.has(eventType)) {
    throw new AppError('Invalid eventType filter. Allowed values: ALL, LOAN, REPAYMENT.', 400);
  }
  if (eventType !== 'ALL') {
    outerConditions.push('t.event_type = ?');
    params.push(eventType);
  }

  const type = String(query.type || '').trim().toUpperCase();
  if (type) {
    if (!ALLOWED_LOAN_TYPES.has(type)) {
      throw new AppError('Invalid type filter. Allowed values: LENT, BORROWED.', 400);
    }
    outerConditions.push('t.loan_type = ?');
    params.push(type);
  }

  const status = String(query.status || '').trim().toUpperCase();
  if (status) {
    if (!ALLOWED_STATUSES.has(status)) {
      throw new AppError('Invalid status filter. Allowed values: ACTIVE, PARTIAL, SETTLED, OVERDUE.', 400);
    }
    if (status === 'OVERDUE') {
      outerConditions.push("t.due_date IS NOT NULL AND t.due_date < CURDATE() AND t.loan_status != 'SETTLED'");
    } else {
      outerConditions.push('t.loan_status = ?');
      params.push(status);
    }
  }

  const search = String(query.search || '').trim();
  if (search) {
    const likeTerm = `%${search}%`;
    outerConditions.push('(t.contact_name LIKE ? OR COALESCE(t.notes, "") LIKE ?)');
    params.push(likeTerm, likeTerm);
  }

  if (query.contactId) {
    if (!/^[1-9]\d*$/.test(String(query.contactId))) {
      throw new AppError('Invalid contactId filter.', 400);
    }
    outerConditions.push('t.contact_id = ?');
    params.push(Number(query.contactId));
  }

  if (query.from) {
    if (!isValidIsoDate(String(query.from))) {
      throw new AppError('Invalid from date filter. Use YYYY-MM-DD.', 400);
    }
    outerConditions.push('t.event_date >= ?');
    params.push(String(query.from));
  }

  if (query.to) {
    if (!isValidIsoDate(String(query.to))) {
      throw new AppError('Invalid to date filter. Use YYYY-MM-DD.', 400);
    }
    outerConditions.push('t.event_date <= ?');
    params.push(String(query.to));
  }

  return {
    whereSql: `WHERE ${outerConditions.join(' AND ')}`,
    params,
  };
}

async function queryTransactionsForUser(userId, query) {
  const { whereSql, params } = buildTransactionFilters(userId, query);

  const sql = `
    SELECT *
    FROM (
      SELECT
        CONCAT('LOAN-', l.id) AS entry_id,
        'LOAN' AS event_type,
        l.id AS loan_id,
        NULL AS repayment_id,
        l.user_id,
        l.contact_id,
        c.full_name AS contact_name,
        l.type AS loan_type,
        l.principal_amount AS amount,
        l.remaining_balance,
        l.status AS loan_status,
        l.loan_date AS event_date,
        l.due_date,
        l.notes,
        l.created_at
      FROM loans l
      INNER JOIN contacts c ON c.id = l.contact_id AND c.user_id = l.user_id
      WHERE l.user_id = ?

      UNION ALL

      SELECT
        CONCAT('REPAY-', r.id) AS entry_id,
        'REPAYMENT' AS event_type,
        r.loan_id,
        r.id AS repayment_id,
        r.user_id,
        l.contact_id,
        c.full_name AS contact_name,
        l.type AS loan_type,
        r.amount,
        l.remaining_balance,
        l.status AS loan_status,
        r.payment_date AS event_date,
        l.due_date,
        r.notes,
        r.created_at
      FROM repayments r
      INNER JOIN loans l ON l.id = r.loan_id AND l.user_id = r.user_id
      INNER JOIN contacts c ON c.id = l.contact_id AND c.user_id = l.user_id
      WHERE r.user_id = ?
    ) AS t
    ${whereSql}
    ORDER BY t.event_date DESC, t.created_at DESC
  `;

  const [rows] = await pool.query(sql, params);

  return rows.map((row) => ({
    entryId: row.entry_id,
    eventType: row.event_type,
    loanId: row.loan_id,
    repaymentId: row.repayment_id,
    contactId: row.contact_id,
    contactName: row.contact_name,
    loanType: row.loan_type,
    directionLabel:
      row.event_type === 'LOAN'
        ? row.loan_type === 'LENT'
          ? 'Money Lent'
          : 'Money Borrowed'
        : row.loan_type === 'LENT'
          ? 'Repayment Received'
          : 'Repayment Made',
    amount: centsToDecimal(toCents(row.amount)),
    remainingBalance: centsToDecimal(toCents(row.remaining_balance)),
    loanStatus: row.loan_status,
    eventDate: formatDateOnly(row.event_date),
    dueDate: formatDateOnly(row.due_date),
    notes: row.notes || null,
    createdAt: row.created_at,
  }));
}

/**
 * GET /api/transactions
 */
async function listTransactions(req, res, next) {
  try {
    const transactions = await queryTransactionsForUser(req.user.id, req.query);
    return res.status(200).json({
      status: 'ok',
      transactions,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listTransactions,
  queryTransactionsForUser,
};


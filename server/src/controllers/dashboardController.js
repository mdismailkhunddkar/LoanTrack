const { pool } = require('../config/db');
const { toCents, centsToDecimal } = require('../utils/money');
const { formatDateOnly } = require('../utils/date');

function serializeDueLoan(row, daysField) {
  return {
    id: row.id,
    contactId: row.contact_id,
    contactName: row.contact_name,
    contactPhone: row.contact_phone || null,
    type: row.type,
    principalAmount: centsToDecimal(toCents(row.principal_amount)),
    remainingBalance: centsToDecimal(toCents(row.remaining_balance)),
    status: row.status,
    loanDate: formatDateOnly(row.loan_date),
    dueDate: formatDateOnly(row.due_date),
    [daysField]: Number(row.day_diff),
  };
}

/**
 * GET /api/dashboard/summary
 */
async function getDashboardSummary(req, res, next) {
  try {
    const userId = req.user.id;

    const [aggregateRows] = await pool.query(
      `SELECT
         COALESCE(SUM(CASE WHEN type = 'LENT' AND status != 'SETTLED' THEN remaining_balance ELSE 0 END), 0) AS total_receivable,
         COALESCE(SUM(CASE WHEN type = 'BORROWED' AND status != 'SETTLED' THEN remaining_balance ELSE 0 END), 0) AS total_payable,
         SUM(CASE WHEN type = 'LENT' AND status != 'SETTLED' THEN 1 ELSE 0 END) AS active_lent_count,
         SUM(CASE WHEN type = 'BORROWED' AND status != 'SETTLED' THEN 1 ELSE 0 END) AS active_borrowed_count,
         SUM(CASE WHEN status = 'SETTLED' THEN 1 ELSE 0 END) AS settled_count,
         SUM(CASE WHEN due_date IS NOT NULL AND due_date < CURDATE() AND status != 'SETTLED' THEN 1 ELSE 0 END) AS overdue_count
       FROM loans
       WHERE user_id = ?`,
      [userId]
    );

    const agg = aggregateRows[0];
    const receivableCents = toCents(agg.total_receivable);
    const payableCents = toCents(agg.total_payable);
    const netCents = receivableCents - payableCents;

    const [overdueRows] = await pool.query(
      `SELECT l.id, l.contact_id, c.full_name AS contact_name, c.phone AS contact_phone,
              l.type, l.principal_amount, l.remaining_balance, l.status, l.loan_date, l.due_date,
              DATEDIFF(CURDATE(), l.due_date) AS day_diff
       FROM loans l
       INNER JOIN contacts c ON c.id = l.contact_id AND c.user_id = l.user_id
       WHERE l.user_id = ? AND l.due_date IS NOT NULL AND l.due_date < CURDATE() AND l.status != 'SETTLED'
       ORDER BY l.due_date ASC, l.id ASC`,
      [userId]
    );

    const [upcomingRows] = await pool.query(
      `SELECT l.id, l.contact_id, c.full_name AS contact_name, c.phone AS contact_phone,
              l.type, l.principal_amount, l.remaining_balance, l.status, l.loan_date, l.due_date,
              DATEDIFF(l.due_date, CURDATE()) AS day_diff
       FROM loans l
       INNER JOIN contacts c ON c.id = l.contact_id AND c.user_id = l.user_id
       WHERE l.user_id = ? AND l.due_date IS NOT NULL AND l.due_date >= CURDATE() AND l.status != 'SETTLED'
       ORDER BY l.due_date ASC, l.id ASC
       LIMIT 10`,
      [userId]
    );

    return res.status(200).json({
      status: 'ok',
      summary: {
        totalReceivable: centsToDecimal(receivableCents),
        totalPayable: centsToDecimal(payableCents),
        netBalance: centsToDecimal(netCents),
        activeLentCount: Number(agg.active_lent_count || 0),
        activeBorrowedCount: Number(agg.active_borrowed_count || 0),
        settledCount: Number(agg.settled_count || 0),
        overdueCount: Number(agg.overdue_count || 0),
      },
      overdueLoans: overdueRows.map((row) => serializeDueLoan(row, 'daysOverdue')),
      upcomingDueLoans: upcomingRows.map((row) => serializeDueLoan(row, 'daysUntilDue')),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDashboardSummary,
};


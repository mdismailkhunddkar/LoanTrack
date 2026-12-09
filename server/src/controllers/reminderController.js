const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { toCents, centsToDecimal } = require('../utils/money');
const { formatDateOnly } = require('../utils/date');
const { sendLoanReminderEmail } = require('../services/emailService');

/**
 * POST /api/loans/:id/reminder
 * Sends an email reminder for an owned, unsettled loan to the authenticated user's registered email.
 */
async function sendLoanReminder(req, res, next) {
  try {
    const loanId = Number(req.params.id);

    const [loanRows] = await pool.query(
      `SELECT l.id, l.user_id, l.contact_id, c.full_name AS contact_name,
              l.type, l.principal_amount, l.remaining_balance, l.status, l.loan_date, l.due_date, l.notes,
              (l.due_date IS NOT NULL AND l.due_date < CURDATE() AND l.status != 'SETTLED') AS is_overdue,
              CASE
                WHEN l.due_date IS NOT NULL AND l.due_date < CURDATE() AND l.status != 'SETTLED'
                THEN DATEDIFF(CURDATE(), l.due_date)
                ELSE 0
              END AS days_overdue
       FROM loans l
       INNER JOIN contacts c ON c.id = l.contact_id AND c.user_id = l.user_id
       WHERE l.id = ? AND l.user_id = ?
       LIMIT 1`,
      [loanId, req.user.id]
    );

    if (loanRows.length === 0) {
      return next(new AppError('Loan not found.', 404));
    }

    const row = loanRows[0];
    const remainingCents = toCents(row.remaining_balance);
    if (row.status === 'SETTLED' || remainingCents <= 0) {
      return next(new AppError('Cannot send an email reminder for an already settled loan.', 400));
    }

    const [userRows] = await pool.query(
      'SELECT id, full_name, email FROM users WHERE id = ? LIMIT 1',
      [req.user.id]
    );

    if (userRows.length === 0 || !userRows[0].email) {
      return next(new AppError('Authenticated user does not have a registered email address.', 400));
    }

    const user = userRows[0];
    const loan = {
      id: row.id,
      contactName: row.contact_name,
      type: row.type,
      principalAmount: centsToDecimal(toCents(row.principal_amount)),
      remainingBalance: centsToDecimal(remainingCents),
      status: row.status,
      loanDate: formatDateOnly(row.loan_date),
      dueDate: formatDateOnly(row.due_date),
      notes: row.notes || null,
      isOverdue: Boolean(row.is_overdue),
      daysOverdue: Number(row.days_overdue || 0),
    };

    const result = await sendLoanReminderEmail({
      recipientEmail: user.email,
      recipientName: user.full_name,
      loan,
    });

    return res.status(200).json({
      status: 'ok',
      message: `Email reminder sent to ${result.recipientEmail}.`,
      recipientEmail: result.recipientEmail,
      loanId: loan.id,
      messageId: result.messageId,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  sendLoanReminder,
};


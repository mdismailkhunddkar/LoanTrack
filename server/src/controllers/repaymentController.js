const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { parsePositiveMoneyToCents, toCents, centsToDecimal } = require('../utils/money');
const { isValidIsoDate, formatDateOnly } = require('../utils/date');

function serializeRepayment(row) {
  return {
    id: row.id,
    loanId: row.loan_id,
    userId: row.user_id,
    amount: centsToDecimal(toCents(row.amount)),
    paymentDate: formatDateOnly(row.payment_date),
    notes: row.notes || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * GET /api/loans/:id/repayments
 */
async function listRepayments(req, res, next) {
  try {
    const loanId = Number(req.params.id);
    const [loanRows] = await pool.query(
      'SELECT id FROM loans WHERE id = ? AND user_id = ? LIMIT 1',
      [loanId, req.user.id]
    );
    if (loanRows.length === 0) {
      return next(new AppError('Loan not found.', 404));
    }

    const [rows] = await pool.query(
      `SELECT id, loan_id, user_id, amount, payment_date, notes, created_at, updated_at
       FROM repayments
       WHERE loan_id = ? AND user_id = ?
       ORDER BY payment_date DESC, id DESC`,
      [loanId, req.user.id]
    );

    return res.status(200).json({
      status: 'ok',
      repayments: rows.map(serializeRepayment),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/loans/:id/repayments
 * Executes inside a DB transaction with row locking to guarantee atomic balance updates
 * and reject overpayments even under concurrent requests.
 */
async function createRepayment(req, res, next) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const loanId = Number(req.params.id);
    const amountCents = parsePositiveMoneyToCents(req.body.amount);
    const paymentDate = String(req.body.paymentDate || '').trim();
    const notes = req.body.notes ? String(req.body.notes).trim() : null;

    if (amountCents === null) {
      await conn.rollback();
      return next(new AppError('Repayment amount must be a positive number with up to 2 decimal places.', 400));
    }
    if (!isValidIsoDate(paymentDate)) {
      await conn.rollback();
      return next(new AppError('paymentDate must be a valid YYYY-MM-DD date.', 400));
    }
    if (notes && notes.length > 255) {
      await conn.rollback();
      return next(new AppError('Notes cannot exceed 255 characters.', 400));
    }

    const [loanRows] = await conn.query(
      'SELECT id, user_id, principal_amount, remaining_balance, status FROM loans WHERE id = ? AND user_id = ? FOR UPDATE',
      [loanId, req.user.id]
    );

    if (loanRows.length === 0) {
      await conn.rollback();
      return next(new AppError('Loan not found.', 404));
    }

    const loan = loanRows[0];
    const remainingCents = toCents(loan.remaining_balance);

    if (loan.status === 'SETTLED' || remainingCents <= 0) {
      await conn.rollback();
      return next(new AppError('This loan is already fully settled.', 400));
    }

    if (amountCents > remainingCents) {
      await conn.rollback();
      return next(
        new AppError(
          `Repayment amount (${centsToDecimal(amountCents)}) exceeds outstanding balance (${centsToDecimal(remainingCents)}).`,
          400
        )
      );
    }

    const [insertResult] = await conn.query(
      'INSERT INTO repayments (loan_id, user_id, amount, payment_date, notes) VALUES (?, ?, ?, ?, ?)',
      [loanId, req.user.id, centsToDecimal(amountCents), paymentDate, notes]
    );

    const newRemainingCents = remainingCents - amountCents;
    const newStatus = newRemainingCents === 0 ? 'SETTLED' : 'PARTIAL';

    await conn.query(
      'UPDATE loans SET remaining_balance = ?, status = ? WHERE id = ? AND user_id = ?',
      [centsToDecimal(newRemainingCents), newStatus, loanId, req.user.id]
    );

    const [repaymentRows] = await conn.query(
      'SELECT id, loan_id, user_id, amount, payment_date, notes, created_at, updated_at FROM repayments WHERE id = ?',
      [insertResult.insertId]
    );

    await conn.commit();

    return res.status(201).json({
      status: 'ok',
      repayment: serializeRepayment(repaymentRows[0]),
      loanUpdate: {
        loanId,
        remainingBalance: centsToDecimal(newRemainingCents),
        status: newStatus,
      },
    });
  } catch (err) {
    await conn.rollback();
    return next(err);
  } finally {
    conn.release();
  }
}

/**
 * DELETE /api/repayments/:id
 * Deletes a repayment and restores the parent loan's remaining balance and status atomically.
 */
async function deleteRepayment(req, res, next) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const repaymentId = Number(req.params.id);
    const [repaymentRows] = await conn.query(
      'SELECT id, loan_id, user_id, amount FROM repayments WHERE id = ? AND user_id = ? FOR UPDATE',
      [repaymentId, req.user.id]
    );

    if (repaymentRows.length === 0) {
      await conn.rollback();
      return next(new AppError('Repayment not found.', 404));
    }

    const repayment = repaymentRows[0];
    const [loanRows] = await conn.query(
      'SELECT id, principal_amount, remaining_balance FROM loans WHERE id = ? AND user_id = ? FOR UPDATE',
      [repayment.loan_id, req.user.id]
    );

    if (loanRows.length === 0) {
      await conn.rollback();
      return next(new AppError('Parent loan not found.', 404));
    }

    const loan = loanRows[0];
    const principalCents = toCents(loan.principal_amount);
    const restoredCents = Math.min(principalCents, toCents(loan.remaining_balance) + toCents(repayment.amount));
    const newStatus = restoredCents === principalCents ? 'ACTIVE' : 'PARTIAL';

    await conn.query('DELETE FROM repayments WHERE id = ? AND user_id = ?', [repaymentId, req.user.id]);
    await conn.query(
      'UPDATE loans SET remaining_balance = ?, status = ? WHERE id = ? AND user_id = ?',
      [centsToDecimal(restoredCents), newStatus, loan.id, req.user.id]
    );

    await conn.commit();

    return res.status(200).json({
      status: 'ok',
      message: 'Repayment deleted and loan balance restored.',
      loanUpdate: {
        loanId: loan.id,
        remainingBalance: centsToDecimal(restoredCents),
        status: newStatus,
      },
    });
  } catch (err) {
    await conn.rollback();
    return next(err);
  } finally {
    conn.release();
  }
}

module.exports = {
  listRepayments,
  createRepayment,
  deleteRepayment,
};


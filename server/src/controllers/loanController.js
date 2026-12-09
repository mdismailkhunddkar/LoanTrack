const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { parsePositiveMoneyToCents, toCents, centsToDecimal } = require('../utils/money');
const { isValidIsoDate, formatDateOnly } = require('../utils/date');

const ALLOWED_LOAN_TYPES = new Set(['LENT', 'BORROWED']);
const ALLOWED_LOAN_STATUSES = new Set(['ACTIVE', 'PARTIAL', 'SETTLED', 'OVERDUE']);

function serializeLoan(row) {
  const principalCents = toCents(row.principal_amount);
  const remainingCents = toCents(row.remaining_balance);
  return {
    id: row.id,
    userId: row.user_id,
    contactId: row.contact_id,
    contactName: row.contact_name,
    contactPhone: row.contact_phone || null,
    type: row.type,
    principalAmount: centsToDecimal(principalCents),
    remainingBalance: centsToDecimal(remainingCents),
    paidAmount: centsToDecimal(Math.max(0, principalCents - remainingCents)),
    status: row.status,
    isOverdue: Boolean(row.is_overdue),
    loanDate: formatDateOnly(row.loan_date),
    dueDate: formatDateOnly(row.due_date),
    notes: row.notes || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Shared filter builder used by both GET /api/loans and CSV export (M7).
 */
function buildLoanQueryFilters(userId, query) {
  const conditions = ['l.user_id = ?'];
  const params = [userId];

  const search = String(query.search || '').trim();
  if (search) {
    const likeTerm = `%${search}%`;
    conditions.push('(c.full_name LIKE ? OR COALESCE(l.notes, "") LIKE ?)');
    params.push(likeTerm, likeTerm);
  }

  const type = String(query.type || '').trim().toUpperCase();
  if (type) {
    if (!ALLOWED_LOAN_TYPES.has(type)) {
      throw new AppError('Invalid type filter. Allowed values: LENT, BORROWED.', 400);
    }
    conditions.push('l.type = ?');
    params.push(type);
  }

  const status = String(query.status || '').trim().toUpperCase();
  if (status) {
    if (!ALLOWED_LOAN_STATUSES.has(status)) {
      throw new AppError('Invalid status filter. Allowed values: ACTIVE, PARTIAL, SETTLED, OVERDUE.', 400);
    }
    if (status === 'OVERDUE') {
      conditions.push("l.due_date IS NOT NULL AND l.due_date < CURDATE() AND l.status != 'SETTLED'");
    } else {
      conditions.push('l.status = ?');
      params.push(status);
    }
  }

  if (query.contactId) {
    if (!/^[1-9]\d*$/.test(String(query.contactId))) {
      throw new AppError('Invalid contactId filter.', 400);
    }
    conditions.push('l.contact_id = ?');
    params.push(Number(query.contactId));
  }

  if (query.from) {
    if (!isValidIsoDate(String(query.from))) {
      throw new AppError('Invalid from date filter. Use YYYY-MM-DD.', 400);
    }
    conditions.push('l.loan_date >= ?');
    params.push(String(query.from));
  }

  if (query.to) {
    if (!isValidIsoDate(String(query.to))) {
      throw new AppError('Invalid to date filter. Use YYYY-MM-DD.', 400);
    }
    conditions.push('l.loan_date <= ?');
    params.push(String(query.to));
  }

  return {
    whereSql: `WHERE ${conditions.join(' AND ')}`,
    params,
  };
}

async function queryLoansForUser(userId, query) {
  const { whereSql, params } = buildLoanQueryFilters(userId, query);
  const [rows] = await pool.query(
    `SELECT l.id, l.user_id, l.contact_id, c.full_name AS contact_name, c.phone AS contact_phone,
            l.type, l.principal_amount, l.remaining_balance, l.status,
            l.loan_date, l.due_date, l.notes, l.created_at, l.updated_at,
            (l.due_date IS NOT NULL AND l.due_date < CURDATE() AND l.status != 'SETTLED') AS is_overdue
     FROM loans l
     INNER JOIN contacts c ON c.id = l.contact_id AND c.user_id = l.user_id
     ${whereSql}
     ORDER BY l.loan_date DESC, l.id DESC`,
    params
  );
  return rows.map(serializeLoan);
}

/**
 * GET /api/loans
 */
async function listLoans(req, res, next) {
  try {
    const loans = await queryLoansForUser(req.user.id, req.query);
    return res.status(200).json({
      status: 'ok',
      loans,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/loans/:id
 */
async function getLoan(req, res, next) {
  try {
    const loanId = Number(req.params.id);
    const [loanRows] = await pool.query(
      `SELECT l.id, l.user_id, l.contact_id, c.full_name AS contact_name, c.phone AS contact_phone,
              l.type, l.principal_amount, l.remaining_balance, l.status,
              l.loan_date, l.due_date, l.notes, l.created_at, l.updated_at,
              (l.due_date IS NOT NULL AND l.due_date < CURDATE() AND l.status != 'SETTLED') AS is_overdue
       FROM loans l
       INNER JOIN contacts c ON c.id = l.contact_id AND c.user_id = l.user_id
       WHERE l.id = ? AND l.user_id = ?
       LIMIT 1`,
      [loanId, req.user.id]
    );

    if (loanRows.length === 0) {
      return next(new AppError('Loan not found.', 404));
    }

    const [repaymentRows] = await pool.query(
      `SELECT id, loan_id, user_id, amount, payment_date, notes, created_at, updated_at
       FROM repayments
       WHERE loan_id = ? AND user_id = ?
       ORDER BY payment_date DESC, id DESC`,
      [loanId, req.user.id]
    );

    return res.status(200).json({
      status: 'ok',
      loan: serializeLoan(loanRows[0]),
      repayments: repaymentRows.map((r) => ({
        id: r.id,
        loanId: r.loan_id,
        userId: r.user_id,
        amount: centsToDecimal(toCents(r.amount)),
        paymentDate: formatDateOnly(r.payment_date),
        notes: r.notes || null,
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/loans
 */
async function createLoan(req, res, next) {
  try {
    const contactId = Number(req.body.contactId);
    const type = String(req.body.type || '').trim().toUpperCase();
    const principalCents = parsePositiveMoneyToCents(req.body.principalAmount);
    const loanDate = String(req.body.loanDate || '').trim();
    const dueDate = req.body.dueDate ? String(req.body.dueDate).trim() : null;
    const notes = req.body.notes ? String(req.body.notes).trim() : null;

    if (!Number.isInteger(contactId) || contactId <= 0) {
      return next(new AppError('Valid contactId is required.', 400));
    }
    if (!ALLOWED_LOAN_TYPES.has(type)) {
      return next(new AppError('Loan type must be LENT or BORROWED.', 400));
    }
    if (principalCents === null) {
      return next(new AppError('principalAmount must be a positive amount with up to 2 decimal places.', 400));
    }
    if (!isValidIsoDate(loanDate)) {
      return next(new AppError('loanDate must be a valid YYYY-MM-DD date.', 400));
    }
    if (dueDate !== null) {
      if (!isValidIsoDate(dueDate)) {
        return next(new AppError('dueDate must be a valid YYYY-MM-DD date.', 400));
      }
      if (dueDate < loanDate) {
        return next(new AppError('dueDate cannot be earlier than loanDate.', 400));
      }
    }

    // Verify contact exists and belongs to the authenticated user.
    const [contactRows] = await pool.query(
      'SELECT id FROM contacts WHERE id = ? AND user_id = ? LIMIT 1',
      [contactId, req.user.id]
    );
    if (contactRows.length === 0) {
      return next(new AppError('Selected contact was not found for this account.', 404));
    }

    const amountStr = centsToDecimal(principalCents);
    const [result] = await pool.query(
      `INSERT INTO loans (user_id, contact_id, type, principal_amount, remaining_balance, status, loan_date, due_date, notes)
       VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?)`,
      [req.user.id, contactId, type, amountStr, amountStr, loanDate, dueDate, notes]
    );

    const [rows] = await pool.query(
      `SELECT l.id, l.user_id, l.contact_id, c.full_name AS contact_name, c.phone AS contact_phone,
              l.type, l.principal_amount, l.remaining_balance, l.status,
              l.loan_date, l.due_date, l.notes, l.created_at, l.updated_at,
              (l.due_date IS NOT NULL AND l.due_date < CURDATE() AND l.status != 'SETTLED') AS is_overdue
       FROM loans l
       INNER JOIN contacts c ON c.id = l.contact_id AND c.user_id = l.user_id
       WHERE l.id = ?`,
      [result.insertId]
    );

    return res.status(201).json({
      status: 'ok',
      loan: serializeLoan(rows[0]),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/loans/:id
 */
async function updateLoan(req, res, next) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const loanId = Number(req.params.id);
    const [existingRows] = await conn.query(
      `SELECT id, user_id, contact_id, type, principal_amount, remaining_balance, status, loan_date, due_date, notes
       FROM loans
       WHERE id = ? AND user_id = ?
       FOR UPDATE`,
      [loanId, req.user.id]
    );

    if (existingRows.length === 0) {
      await conn.rollback();
      return next(new AppError('Loan not found.', 404));
    }

    const existing = existingRows[0];
    const nextContactId = req.body.contactId !== undefined ? Number(req.body.contactId) : existing.contact_id;
    const nextType = req.body.type !== undefined ? String(req.body.type).trim().toUpperCase() : existing.type;
    const nextPrincipalCents = req.body.principalAmount !== undefined
      ? parsePositiveMoneyToCents(req.body.principalAmount)
      : toCents(existing.principal_amount);
    const nextLoanDate = req.body.loanDate !== undefined
      ? String(req.body.loanDate).trim()
      : formatDateOnly(existing.loan_date);
    const nextDueDate = req.body.dueDate !== undefined
      ? (req.body.dueDate ? String(req.body.dueDate).trim() : null)
      : formatDateOnly(existing.due_date);
    const nextNotes = req.body.notes !== undefined
      ? (req.body.notes ? String(req.body.notes).trim() : null)
      : existing.notes;

    if (!Number.isInteger(nextContactId) || nextContactId <= 0) {
      await conn.rollback();
      return next(new AppError('Valid contactId is required.', 400));
    }
    if (!ALLOWED_LOAN_TYPES.has(nextType)) {
      await conn.rollback();
      return next(new AppError('Loan type must be LENT or BORROWED.', 400));
    }
    if (nextPrincipalCents === null) {
      await conn.rollback();
      return next(new AppError('principalAmount must be a positive amount with up to 2 decimal places.', 400));
    }
    if (!isValidIsoDate(nextLoanDate)) {
      await conn.rollback();
      return next(new AppError('loanDate must be a valid YYYY-MM-DD date.', 400));
    }
    if (nextDueDate !== null) {
      if (!isValidIsoDate(nextDueDate)) {
        await conn.rollback();
        return next(new AppError('dueDate must be a valid YYYY-MM-DD date.', 400));
      }
      if (nextDueDate < nextLoanDate) {
        await conn.rollback();
        return next(new AppError('dueDate cannot be earlier than loanDate.', 400));
      }
    }

    if (nextContactId !== existing.contact_id) {
      const [contactRows] = await conn.query(
        'SELECT id FROM contacts WHERE id = ? AND user_id = ? LIMIT 1',
        [nextContactId, req.user.id]
      );
      if (contactRows.length === 0) {
        await conn.rollback();
        return next(new AppError('Selected contact was not found for this account.', 404));
      }
    }

    const [paidRows] = await conn.query(
      'SELECT COALESCE(SUM(amount), 0) AS total_paid FROM repayments WHERE loan_id = ? AND user_id = ?',
      [loanId, req.user.id]
    );
    const totalPaidCents = toCents(paidRows[0].total_paid);

    if (nextPrincipalCents < totalPaidCents) {
      await conn.rollback();
      return next(
        new AppError(
          `Principal amount (${centsToDecimal(nextPrincipalCents)}) cannot be less than already repaid total (${centsToDecimal(totalPaidCents)}).`,
          400
        )
      );
    }

    const newRemainingCents = nextPrincipalCents - totalPaidCents;
    let newStatus = 'ACTIVE';
    if (newRemainingCents === 0) {
      newStatus = 'SETTLED';
    } else if (totalPaidCents > 0) {
      newStatus = 'PARTIAL';
    }

    await conn.query(
      `UPDATE loans
       SET contact_id = ?, type = ?, principal_amount = ?, remaining_balance = ?, status = ?, loan_date = ?, due_date = ?, notes = ?
       WHERE id = ? AND user_id = ?`,
      [
        nextContactId,
        nextType,
        centsToDecimal(nextPrincipalCents),
        centsToDecimal(newRemainingCents),
        newStatus,
        nextLoanDate,
        nextDueDate,
        nextNotes,
        loanId,
        req.user.id,
      ]
    );

    await conn.commit();

    const [updatedRows] = await pool.query(
      `SELECT l.id, l.user_id, l.contact_id, c.full_name AS contact_name, c.phone AS contact_phone,
              l.type, l.principal_amount, l.remaining_balance, l.status,
              l.loan_date, l.due_date, l.notes, l.created_at, l.updated_at,
              (l.due_date IS NOT NULL AND l.due_date < CURDATE() AND l.status != 'SETTLED') AS is_overdue
       FROM loans l
       INNER JOIN contacts c ON c.id = l.contact_id AND c.user_id = l.user_id
       WHERE l.id = ? AND l.user_id = ?`,
      [loanId, req.user.id]
    );

    return res.status(200).json({
      status: 'ok',
      loan: serializeLoan(updatedRows[0]),
    });
  } catch (err) {
    await conn.rollback();
    return next(err);
  } finally {
    conn.release();
  }
}

/**
 * DELETE /api/loans/:id
 */
async function deleteLoan(req, res, next) {
  try {
    const loanId = Number(req.params.id);
    const [result] = await pool.query(
      'DELETE FROM loans WHERE id = ? AND user_id = ?',
      [loanId, req.user.id]
    );

    if (result.affectedRows === 0) {
      return next(new AppError('Loan not found.', 404));
    }

    return res.status(200).json({
      status: 'ok',
      message: 'Loan deleted successfully.',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listLoans,
  getLoan,
  createLoan,
  updateLoan,
  deleteLoan,
  queryLoansForUser,
};


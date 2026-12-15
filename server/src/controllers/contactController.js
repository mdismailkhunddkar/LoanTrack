const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { toCents, centsToDecimal } = require('../utils/money');
const { queryLoansForUser } = require('./loanController');
const { queryTransactionsForUser } = require('./transactionController');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function serializeContact(row) {
  const receivableCents = row.receivable_balance !== undefined ? toCents(row.receivable_balance) : null;
  const payableCents = row.payable_balance !== undefined ? toCents(row.payable_balance) : null;

  return {
    id: row.id,
    userId: row.user_id,
    fullName: row.full_name,
    phone: row.phone || null,
    email: row.email || null,
    notes: row.notes || null,
    loanCount: row.loan_count !== undefined ? Number(row.loan_count) : undefined,
    receivableBalance: receivableCents !== null ? centsToDecimal(receivableCents) : undefined,
    payableBalance: payableCents !== null ? centsToDecimal(payableCents) : undefined,
    netBalance:
      receivableCents !== null && payableCents !== null
        ? centsToDecimal(receivableCents - payableCents)
        : undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function validateContactInput(body, isUpdate = false) {
  const fullName = body.fullName !== undefined ? String(body.fullName).trim() : undefined;
  const phone = body.phone !== undefined ? (body.phone ? String(body.phone).trim() : null) : undefined;
  const email = body.email !== undefined ? (body.email ? String(body.email).trim().toLowerCase() : null) : undefined;
  const notes = body.notes !== undefined ? (body.notes ? String(body.notes).trim() : null) : undefined;

  if (!isUpdate || fullName !== undefined) {
    if (!fullName || fullName.length < 1 || fullName.length > 120) {
      throw new AppError('Contact fullName is required and must be at most 120 characters.', 400);
    }
  }
  if (phone && phone.length > 30) {
    throw new AppError('Phone number cannot exceed 30 characters.', 400);
  }
  if (email && !EMAIL_REGEX.test(email)) {
    throw new AppError('Contact email format is invalid.', 400);
  }
  if (notes && notes.length > 500) {
    throw new AppError('Notes cannot exceed 500 characters.', 400);
  }

  return { fullName, phone, email, notes };
}

/**
 * GET /api/contacts?search=
 */
async function listContacts(req, res, next) {
  try {
    const search = String(req.query.search || '').trim();
    const params = [req.user.id];
    let whereSql = 'WHERE c.user_id = ?';

    if (search) {
      const likeTerm = `%${search}%`;
      whereSql += ' AND (c.full_name LIKE ? OR c.phone LIKE ? OR c.email LIKE ?)';
      params.push(likeTerm, likeTerm, likeTerm);
    }

    const [rows] = await pool.query(
      `SELECT c.id, c.user_id, c.full_name, c.phone, c.email, c.notes, c.created_at, c.updated_at,
              COUNT(l.id) AS loan_count,
              COALESCE(SUM(CASE WHEN l.type = 'LENT' AND l.status != 'SETTLED' THEN l.remaining_balance ELSE 0 END), 0) AS receivable_balance,
              COALESCE(SUM(CASE WHEN l.type = 'BORROWED' AND l.status != 'SETTLED' THEN l.remaining_balance ELSE 0 END), 0) AS payable_balance
       FROM contacts c
       LEFT JOIN loans l ON l.contact_id = c.id AND l.user_id = c.user_id
       ${whereSql}
       GROUP BY c.id
       ORDER BY c.full_name ASC, c.id DESC`,
      params
    );

    return res.status(200).json({
      status: 'ok',
      contacts: rows.map(serializeContact),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/contacts/:id
 */
async function getContact(req, res, next) {
  try {
    const contactId = Number(req.params.id);
    const [rows] = await pool.query(
      `SELECT c.id, c.user_id, c.full_name, c.phone, c.email, c.notes, c.created_at, c.updated_at,
              COUNT(l.id) AS loan_count,
              COALESCE(SUM(CASE WHEN l.type = 'LENT' AND l.status != 'SETTLED' THEN l.remaining_balance ELSE 0 END), 0) AS receivable_balance,
              COALESCE(SUM(CASE WHEN l.type = 'BORROWED' AND l.status != 'SETTLED' THEN l.remaining_balance ELSE 0 END), 0) AS payable_balance
       FROM contacts c
       LEFT JOIN loans l ON l.contact_id = c.id AND l.user_id = c.user_id
       WHERE c.id = ? AND c.user_id = ?
       GROUP BY c.id
       LIMIT 1`,
      [contactId, req.user.id]
    );

    if (rows.length === 0) {
      return next(new AppError('Contact not found.', 404));
    }

    const [loans, transactions] = await Promise.all([
      queryLoansForUser(req.user.id, { contactId }),
      queryTransactionsForUser(req.user.id, { contactId }),
    ]);

    return res.status(200).json({
      status: 'ok',
      contact: serializeContact(rows[0]),
      loans,
      transactions,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/contacts
 */
async function createContact(req, res, next) {
  try {
    const { fullName, phone = null, email = null, notes = null } = validateContactInput(req.body, false);

    const [result] = await pool.query(
      'INSERT INTO contacts (user_id, full_name, phone, email, notes) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, fullName, phone, email, notes]
    );

    const [rows] = await pool.query(
      'SELECT id, user_id, full_name, phone, email, notes, created_at, updated_at FROM contacts WHERE id = ?',
      [result.insertId]
    );

    return res.status(201).json({
      status: 'ok',
      contact: serializeContact({ ...rows[0], loan_count: 0 }),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/contacts/:id
 */
async function updateContact(req, res, next) {
  try {
    const contactId = Number(req.params.id);
    const [existingRows] = await pool.query(
      'SELECT id, user_id, full_name, phone, email, notes FROM contacts WHERE id = ? AND user_id = ? LIMIT 1',
      [contactId, req.user.id]
    );

    if (existingRows.length === 0) {
      return next(new AppError('Contact not found.', 404));
    }

    const existing = existingRows[0];
    const parsed = validateContactInput(req.body, true);

    const nextFullName = parsed.fullName !== undefined ? parsed.fullName : existing.full_name;
    const nextPhone = parsed.phone !== undefined ? parsed.phone : existing.phone;
    const nextEmail = parsed.email !== undefined ? parsed.email : existing.email;
    const nextNotes = parsed.notes !== undefined ? parsed.notes : existing.notes;

    await pool.query(
      'UPDATE contacts SET full_name = ?, phone = ?, email = ?, notes = ? WHERE id = ? AND user_id = ?',
      [nextFullName, nextPhone, nextEmail, nextNotes, contactId, req.user.id]
    );

    const [updatedRows] = await pool.query(
      'SELECT id, user_id, full_name, phone, email, notes, created_at, updated_at FROM contacts WHERE id = ?',
      [contactId]
    );

    return res.status(200).json({
      status: 'ok',
      contact: serializeContact(updatedRows[0]),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/contacts/:id
 */
async function deleteContact(req, res, next) {
  try {
    const contactId = Number(req.params.id);
    const [result] = await pool.query(
      'DELETE FROM contacts WHERE id = ? AND user_id = ?',
      [contactId, req.user.id]
    );

    if (result.affectedRows === 0) {
      return next(new AppError('Contact not found.', 404));
    }

    return res.status(200).json({
      status: 'ok',
      message: 'Contact deleted successfully.',
    });
  } catch (err) {
    if (err && (err.code === 'ER_ROW_IS_REFERENCED_2' || err.errno === 1451)) {
      return next(
        new AppError(
          'Cannot delete contact with existing loans. Delete or clear associated loans first.',
          409
        )
      );
    }
    return next(err);
  }
}

module.exports = {
  listContacts,
  getContact,
  createContact,
  updateContact,
  deleteContact,
};


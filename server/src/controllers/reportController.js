const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { toCents, centsToDecimal } = require('../utils/money');
const { queryLoansForUser } = require('./loanController');
const { queryTransactionsForUser } = require('./transactionController');

/**
 * Escapes CSV cell values and guards against spreadsheet formula injection.
 */
function formatCsvCell(value) {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function buildCsv(headers, rows) {
  const headerLine = headers.map(formatCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(formatCsvCell).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

/**
 * GET /api/reports/loans.csv
 */
async function exportLoansCsv(req, res, next) {
  try {
    const loans = await queryLoansForUser(req.user.id, req.query);
    const headers = [
      'Loan ID',
      'Contact',
      'Type',
      'Principal Amount',
      'Paid Amount',
      'Remaining Balance',
      'Status',
      'Overdue',
      'Loan Date',
      'Due Date',
      'Notes',
    ];
    const rows = loans.map((l) => [
      l.id,
      l.contactName,
      l.type,
      l.principalAmount,
      l.paidAmount,
      l.remainingBalance,
      l.status,
      l.isOverdue ? 'YES' : 'NO',
      l.loanDate,
      l.dueDate || '',
      l.notes || '',
    ]);

    const csv = buildCsv(headers, rows);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="loantrack-loans.csv"');
    return res.status(200).send(csv);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/reports/transactions.csv
 */
async function exportTransactionsCsv(req, res, next) {
  try {
    const transactions = await queryTransactionsForUser(req.user.id, req.query);
    const headers = [
      'Entry ID',
      'Event Type',
      'Direction',
      'Contact',
      'Loan Type',
      'Amount',
      'Remaining Balance',
      'Loan Status',
      'Event Date',
      'Due Date',
      'Notes',
    ];
    const rows = transactions.map((t) => [
      t.entryId,
      t.eventType,
      t.directionLabel,
      t.contactName,
      t.loanType,
      t.amount,
      t.remainingBalance,
      t.loanStatus,
      t.eventDate,
      t.dueDate || '',
      t.notes || '',
    ]);

    const csv = buildCsv(headers, rows);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="loantrack-transactions.csv"');
    return res.status(200).send(csv);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/reports/contacts/:id.csv
 */
async function exportContactStatementCsv(req, res, next) {
  try {
    const contactId = Number(req.params.id);
    const [contactRows] = await pool.query(
      `SELECT c.id, c.full_name, c.phone, c.email,
              COALESCE(SUM(CASE WHEN l.type = 'LENT' AND l.status != 'SETTLED' THEN l.remaining_balance ELSE 0 END), 0) AS receivable_balance,
              COALESCE(SUM(CASE WHEN l.type = 'BORROWED' AND l.status != 'SETTLED' THEN l.remaining_balance ELSE 0 END), 0) AS payable_balance
       FROM contacts c
       LEFT JOIN loans l ON l.contact_id = c.id AND l.user_id = c.user_id
       WHERE c.id = ? AND c.user_id = ?
       GROUP BY c.id
       LIMIT 1`,
      [contactId, req.user.id]
    );

    if (contactRows.length === 0) {
      return next(new AppError('Contact not found.', 404));
    }

    const contact = contactRows[0];
    const receivableCents = toCents(contact.receivable_balance);
    const payableCents = toCents(contact.payable_balance);
    const netCents = receivableCents - payableCents;

    const transactions = await queryTransactionsForUser(req.user.id, {
      ...req.query,
      contactId,
    });

    const summaryLines = [
      ['Contact Statement', contact.full_name, contact.phone || '', contact.email || ''],
      ['Total Receivable', centsToDecimal(receivableCents), 'Total Payable', centsToDecimal(payableCents), 'Net Balance', centsToDecimal(netCents)],
      [],
    ]
      .map((row) => row.map(formatCsvCell).join(','))
      .join('\r\n');

    const headers = [
      'Entry ID',
      'Event Type',
      'Direction',
      'Loan Type',
      'Amount',
      'Remaining Balance',
      'Loan Status',
      'Event Date',
      'Due Date',
      'Notes',
    ];
    const rows = transactions.map((t) => [
      t.entryId,
      t.eventType,
      t.directionLabel,
      t.loanType,
      t.amount,
      t.remainingBalance,
      t.loanStatus,
      t.eventDate,
      t.dueDate || '',
      t.notes || '',
    ]);

    const csv = `${summaryLines}\r\n${buildCsv(headers, rows)}`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="loantrack-contact-${contactId}-statement.csv"`
    );
    return res.status(200).send(csv);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  exportLoansCsv,
  exportTransactionsCsv,
  exportContactStatementCsv,
};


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

module.exports = {
  exportLoansCsv,
  exportTransactionsCsv,
};

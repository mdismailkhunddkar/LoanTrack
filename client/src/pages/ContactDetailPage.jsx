import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { contactsApi, extractApiError, reportsApi } from '../services/api';
import { formatAmount, statusBadgeClass } from '../utils/formatters';

export default function ContactDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  const loadContact = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await contactsApi.get(id);
      setData(res);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load contact details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadContact();
  }, [loadContact]);

  const handleDownloadStatement = async () => {
    setDownloading(true);
    setError('');
    try {
      await reportsApi.downloadCsv(
        `/reports/contacts/${id}.csv`,
        {},
        `loantrack-contact-${id}-statement.csv`
      );
    } catch (err) {
      setError(extractApiError(err, 'Failed to download contact statement CSV.'));
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return <div className="text-muted small">Loading contact details...</div>;
  }

  if (error && !data) {
    return (
      <div>
        <div className="alert alert-danger">{error}</div>
        <Link to="/contacts" className="btn btn-outline-secondary btn-sm">
          Back to Contacts
        </Link>
      </div>
    );
  }

  const contact = data?.contact;
  const loans = data?.loans || [];
  const transactions = data?.transactions || [];
  const netNumeric = Number(contact?.netBalance || 0);

  return (
    <div className="container-fluid px-0">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <div className="no-print mb-1">
            <Link to="/contacts" className="small text-decoration-none">
              &larr; Back to Contacts
            </Link>
          </div>
          <h2 className="h4 mb-0">{contact.fullName} — Statement &amp; Activity</h2>
          <div className="text-muted small">
            {[contact.phone, contact.email].filter(Boolean).join(' • ') || 'No phone or email'}
          </div>
          {contact.notes && <div className="small text-secondary mt-1">{contact.notes}</div>}
        </div>

        <div className="d-flex flex-wrap gap-2 no-print">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleDownloadStatement}
            disabled={downloading}
          >
            {downloading ? 'Exporting...' : 'Download Statement CSV'}
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={() => window.print()}
          >
            Print / Save PDF
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}

      {/* Per-Contact Balance Summary */}
      <div className="row g-3 mb-4">
        <div className="col-12 col-md-4">
          <div className="card shadow-sm lt-stat-card border-start border-4 border-success">
            <div className="card-body">
              <div className="text-muted small fw-semibold text-uppercase">Receivable (Lent)</div>
              <div className="fs-4 fw-bold text-success mt-1">
                {formatAmount(contact.receivableBalance)}
              </div>
            </div>
          </div>
        </div>
        <div className="col-12 col-md-4">
          <div className="card shadow-sm lt-stat-card border-start border-4 border-danger">
            <div className="card-body">
              <div className="text-muted small fw-semibold text-uppercase">Payable (Borrowed)</div>
              <div className="fs-4 fw-bold text-danger mt-1">
                {formatAmount(contact.payableBalance)}
              </div>
            </div>
          </div>
        </div>
        <div className="col-12 col-md-4">
          <div className="card shadow-sm lt-stat-card border-start border-4 border-primary">
            <div className="card-body">
              <div className="text-muted small fw-semibold text-uppercase">Net Contact Balance</div>
              <div className={`fs-4 fw-bold mt-1 ${netNumeric >= 0 ? 'text-primary' : 'text-danger'}`}>
                {formatAmount(contact.netBalance)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Loans with Contact */}
      <div className="card shadow-sm lt-stat-card mb-4">
        <div className="card-header bg-white d-flex justify-content-between align-items-center">
          <span className="fw-semibold">Loans with {contact.fullName} ({loans.length})</span>
          <Link to="/loans" className="btn btn-outline-primary btn-sm no-print">
            Manage Loans
          </Link>
        </div>
        <div className="card-body p-0">
          {loans.length === 0 ? (
            <div className="p-3 text-muted small">No loans recorded with this contact yet.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover mb-0 align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Type</th>
                    <th className="text-end">Principal</th>
                    <th className="text-end">Remaining</th>
                    <th>Loan Date</th>
                    <th>Due Date</th>
                    <th>Status</th>
                    <th className="text-end no-print">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {loans.map((loan) => (
                    <tr key={loan.id}>
                      <td>
                        <span
                          className={`badge ${
                            loan.type === 'LENT' ? 'text-bg-success' : 'text-bg-secondary'
                          }`}
                        >
                          {loan.type}
                        </span>
                      </td>
                      <td className="text-end">{formatAmount(loan.principalAmount)}</td>
                      <td className="text-end fw-semibold">{formatAmount(loan.remainingBalance)}</td>
                      <td>{loan.loanDate}</td>
                      <td>
                        {loan.dueDate || '—'}{' '}
                        {loan.isOverdue && <span className="badge text-bg-danger">OVERDUE</span>}
                      </td>
                      <td>
                        <span className={`badge ${statusBadgeClass(loan.status)}`}>
                          {loan.status}
                        </span>
                      </td>
                      <td className="text-end no-print">
                        <Link to={`/loans/${loan.id}`} className="btn btn-outline-primary btn-sm">
                          View Loan
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* All Associated Transactions */}
      <div className="card shadow-sm lt-stat-card">
        <div className="card-header bg-white fw-semibold">
          All Transactions ({transactions.length})
        </div>
        <div className="card-body p-0">
          {transactions.length === 0 ? (
            <div className="p-3 text-muted small">No transactions for this contact yet.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover mb-0 align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Date</th>
                    <th>Activity</th>
                    <th className="text-end">Amount</th>
                    <th className="text-end">Remaining</th>
                    <th>Status</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((t) => (
                    <tr key={t.entryId}>
                      <td>{t.eventDate}</td>
                      <td>
                        <span
                          className={`badge ${
                            t.eventType === 'REPAYMENT' ? 'text-bg-info' : 'text-bg-light border'
                          } me-1`}
                        >
                          {t.eventType}
                        </span>
                        <span className="small fw-semibold">{t.directionLabel}</span>
                      </td>
                      <td className="text-end fw-semibold">{formatAmount(t.amount)}</td>
                      <td className="text-end">{formatAmount(t.remainingBalance)}</td>
                      <td>
                        <span className={`badge ${statusBadgeClass(t.loanStatus)}`}>
                          {t.loanStatus}
                        </span>
                      </td>
                      <td className="text-muted small">{t.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


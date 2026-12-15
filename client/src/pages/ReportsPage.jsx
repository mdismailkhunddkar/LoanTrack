import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { contactsApi, extractApiError, reportsApi } from '../services/api';

export default function ReportsPage() {
  const [contacts, setContacts] = useState([]);
  const [selectedContactId, setSelectedContactId] = useState('');
  const [filters, setFilters] = useState({
    type: '',
    status: '',
    from: '',
    to: '',
  });
  const [downloading, setDownloading] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    contactsApi
      .list()
      .then((res) => {
        if (active) {
          const list = res.contacts || [];
          setContacts(list);
          if (list.length > 0) {
            setSelectedContactId(String(list[0].id));
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const cleanParams = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== '')
  );

  const handleDownload = async (kind) => {
    setError('');
    setDownloading(kind);
    try {
      if (kind === 'loans') {
        await reportsApi.downloadCsv('/reports/loans.csv', cleanParams, 'loantrack-loans.csv');
      } else if (kind === 'transactions') {
        await reportsApi.downloadCsv(
          '/reports/transactions.csv',
          cleanParams,
          'loantrack-transactions.csv'
        );
      } else if (kind === 'contact') {
        if (!selectedContactId) {
          setError('Please select a contact first.');
          return;
        }
        await reportsApi.downloadCsv(
          `/reports/contacts/${selectedContactId}.csv`,
          cleanParams,
          `loantrack-contact-${selectedContactId}-statement.csv`
        );
      }
    } catch (err) {
      setError(extractApiError(err, 'Failed to download CSV report.'));
    } finally {
      setDownloading('');
    }
  };

  return (
    <div className="container-fluid px-0">
      <div className="mb-3">
        <h2 className="h4 mb-0">Reports &amp; Export (CSV / PDF)</h2>
        <small className="text-muted">
          Download filtered loan records, transaction history, or individual contact statements
        </small>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}

      <div className="card shadow-sm lt-stat-card mb-3">
        <div className="card-header bg-white fw-semibold">Optional Export Filters</div>
        <div className="card-body">
          <div className="row g-2">
            <div className="col-6 col-md-3">
              <label className="form-label small text-muted mb-1">Loan Type</label>
              <select
                className="form-select form-select-sm"
                value={filters.type}
                onChange={(e) => setFilters((p) => ({ ...p, type: e.target.value }))}
              >
                <option value="">All Types</option>
                <option value="LENT">LENT</option>
                <option value="BORROWED">BORROWED</option>
              </select>
            </div>
            <div className="col-6 col-md-3">
              <label className="form-label small text-muted mb-1">Status</label>
              <select
                className="form-select form-select-sm"
                value={filters.status}
                onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="PARTIAL">PARTIAL</option>
                <option value="SETTLED">SETTLED</option>
                <option value="OVERDUE">OVERDUE</option>
              </select>
            </div>
            <div className="col-6 col-md-3">
              <label className="form-label small text-muted mb-1">From Date</label>
              <input
                type="date"
                className="form-control form-control-sm"
                value={filters.from}
                onChange={(e) => setFilters((p) => ({ ...p, from: e.target.value }))}
              />
            </div>
            <div className="col-6 col-md-3">
              <label className="form-label small text-muted mb-1">To Date</label>
              <input
                type="date"
                className="form-control form-control-sm"
                value={filters.to}
                onChange={(e) => setFilters((p) => ({ ...p, to: e.target.value }))}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-12 col-lg-4">
          <div className="card shadow-sm h-100 lt-stat-card">
            <div className="card-body d-flex flex-column justify-content-between">
              <div>
                <h3 className="h5">Loans Summary CSV</h3>
                <p className="text-muted small">
                  Exports all matching loans with contact, type, principal, paid amount, remaining
                  balance, status, overdue flag, loan date, due date, and notes.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleDownload('loans')}
                disabled={downloading !== ''}
              >
                {downloading === 'loans' ? 'Generating CSV...' : 'Download Loans CSV'}
              </button>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-4">
          <div className="card shadow-sm h-100 lt-stat-card">
            <div className="card-body d-flex flex-column justify-content-between">
              <div>
                <h3 className="h5">Transaction History CSV</h3>
                <p className="text-muted small">
                  Exports chronological loan originations and repayments with direction labels,
                  amounts, remaining balances, and dates.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-outline-primary"
                onClick={() => handleDownload('transactions')}
                disabled={downloading !== ''}
              >
                {downloading === 'transactions'
                  ? 'Generating CSV...'
                  : 'Download Transactions CSV'}
              </button>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-4">
          <div className="card shadow-sm h-100 lt-stat-card">
            <div className="card-body d-flex flex-column justify-content-between">
              <div>
                <h3 className="h5">Contact Statement (CSV / PDF)</h3>
                <p className="text-muted small">
                  Export a single contact&apos;s balance summary and full transaction statement.
                </p>
                <div className="mb-3">
                  <label htmlFor="reportContactSelect" className="form-label small text-muted mb-1">
                    Select Contact
                  </label>
                  <select
                    id="reportContactSelect"
                    className="form-select form-select-sm"
                    value={selectedContactId}
                    onChange={(e) => setSelectedContactId(e.target.value)}
                    disabled={contacts.length === 0}
                  >
                    {contacts.length === 0 ? (
                      <option value="">No contacts available</option>
                    ) : (
                      contacts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.fullName}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div className="d-grid gap-2">
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={() => handleDownload('contact')}
                  disabled={downloading !== '' || !selectedContactId}
                >
                  {downloading === 'contact' ? 'Generating CSV...' : 'Download Contact Statement CSV'}
                </button>
                {selectedContactId && (
                  <Link
                    to={`/contacts/${selectedContactId}`}
                    className="btn btn-outline-secondary btn-sm"
                  >
                    Open Printable Statement (PDF)
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

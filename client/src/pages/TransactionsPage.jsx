import { useCallback, useEffect, useState } from 'react';
import { extractApiError, transactionsApi } from '../services/api';
import { formatAmount, statusBadgeClass } from '../utils/formatters';

const DEFAULT_FILTERS = {
  search: '',
  eventType: 'ALL',
  type: '',
  status: '',
  from: '',
  to: '',
};

export default function TransactionsPage() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const cleanParams = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => value !== '')
      );
      const data = await transactionsApi.list(cleanParams);
      setTransactions(data.transactions || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load transaction history.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  return (
    <div className="container-fluid px-0">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h2 className="h4 mb-0">Transaction History &amp; Search</h2>
          <small className="text-muted">Chronological ledger of all loans and repayments</small>
        </div>
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          onClick={() => setFilters(DEFAULT_FILTERS)}
        >
          Reset Filters
        </button>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}

      <div className="card shadow-sm lt-stat-card mb-3">
        <div className="card-body">
          <div className="row g-2">
            <div className="col-12 col-md-3">
              <label className="form-label small text-muted mb-1">Search Contact / Notes</label>
              <input
                type="search"
                className="form-control form-control-sm"
                placeholder="Contact name or note..."
                value={filters.search}
                onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              />
            </div>

            <div className="col-6 col-md-2">
              <label className="form-label small text-muted mb-1">Entry Type</label>
              <select
                className="form-select form-select-sm"
                value={filters.eventType}
                onChange={(e) => setFilters((p) => ({ ...p, eventType: e.target.value }))}
              >
                <option value="ALL">All Entries</option>
                <option value="LOAN">Loans Only</option>
                <option value="REPAYMENT">Repayments Only</option>
              </select>
            </div>

            <div className="col-6 col-md-2">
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

            <div className="col-6 col-md-2">
              <label className="form-label small text-muted mb-1">Loan Status</label>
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
              <div className="row g-1">
                <div className="col-6">
                  <label className="form-label small text-muted mb-1">From</label>
                  <input
                    type="date"
                    className="form-control form-control-sm"
                    value={filters.from}
                    onChange={(e) => setFilters((p) => ({ ...p, from: e.target.value }))}
                  />
                </div>
                <div className="col-6">
                  <label className="form-label small text-muted mb-1">To</label>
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
        </div>
      </div>

      <div className="card shadow-sm lt-stat-card">
        <div className="card-body p-0">
          {loading ? (
            <div className="p-3 text-muted small">Loading transactions...</div>
          ) : transactions.length === 0 ? (
            <div className="p-3 text-muted small">No transactions found matching your filters.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover mb-0 align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Date</th>
                    <th>Activity</th>
                    <th>Contact</th>
                    <th className="text-end">Amount</th>
                    <th className="text-end">Loan Remaining</th>
                    <th>Loan Status</th>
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
                      <td>{t.contactName}</td>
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


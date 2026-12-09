import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { dashboardApi, extractApiError } from '../services/api';
import { formatAmount, statusBadgeClass } from '../utils/formatters';

export default function DashboardPage() {
  const { healthState, refreshHealth } = useOutletContext();
  const [summaryData, setSummaryData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await dashboardApi.getSummary();
      setSummaryData(data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load dashboard summary.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const summary = summaryData?.summary || {
    totalReceivable: '0.00',
    totalPayable: '0.00',
    netBalance: '0.00',
    activeLentCount: 0,
    activeBorrowedCount: 0,
    settledCount: 0,
    overdueCount: 0,
  };
  const overdueLoans = summaryData?.overdueLoans || [];
  const upcomingDueLoans = summaryData?.upcomingDueLoans || [];
  const netNumeric = Number(summary.netBalance || 0);
  const healthResult = healthState?.result;

  return (
    <div className="container-fluid px-0">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h2 className="h4 mb-0">Dashboard Overview</h2>
          <small className="text-muted">Live balances, upcoming due dates, and overdue alerts</small>
        </div>
        <div className="d-flex gap-2">
          <Link to="/loans" className="btn btn-primary btn-sm">
            Manage Loans
          </Link>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={loadDashboard}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Summary Cards */}
      <div className="row g-3 mb-4">
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card shadow-sm h-100 lt-stat-card border-start border-4 border-success">
            <div className="card-body">
              <div className="text-muted small fw-semibold text-uppercase">Total Receivable</div>
              <div className="fs-3 fw-bold my-2 text-success">
                {loading ? '...' : formatAmount(summary.totalReceivable)}
              </div>
              <div className="small text-muted">
                {summary.activeLentCount} active lent loan(s)
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card shadow-sm h-100 lt-stat-card border-start border-4 border-danger">
            <div className="card-body">
              <div className="text-muted small fw-semibold text-uppercase">Total Payable</div>
              <div className="fs-3 fw-bold my-2 text-danger">
                {loading ? '...' : formatAmount(summary.totalPayable)}
              </div>
              <div className="small text-muted">
                {summary.activeBorrowedCount} active borrowed loan(s)
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card shadow-sm h-100 lt-stat-card border-start border-4 border-primary">
            <div className="card-body">
              <div className="text-muted small fw-semibold text-uppercase">Net Balance</div>
              <div
                className={`fs-3 fw-bold my-2 ${
                  netNumeric >= 0 ? 'text-primary' : 'text-danger'
                }`}
              >
                {loading ? '...' : formatAmount(summary.netBalance)}
              </div>
              <div className="small text-muted">
                {summary.settledCount} settled loan(s)
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card shadow-sm h-100 lt-stat-card border-start border-4 border-warning">
            <div className="card-body">
              <div className="text-muted small fw-semibold text-uppercase">Overdue Loans</div>
              <div className="fs-3 fw-bold my-2 text-warning-emphasis">
                {loading ? '...' : summary.overdueCount}
              </div>
              <div className="small text-muted">
                Unsettled loans past due date
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Overdue and Upcoming Due Dates */}
      <div className="row g-3 mb-4">
        <div className="col-12 col-lg-6">
          <div className="card shadow-sm h-100 lt-stat-card">
            <div className="card-header bg-white d-flex justify-content-between align-items-center">
              <span className="fw-semibold text-danger">Overdue Loans</span>
              <span className="badge text-bg-danger">{overdueLoans.length}</span>
            </div>
            <div className="card-body p-0">
              {overdueLoans.length === 0 ? (
                <div className="p-3 text-muted small">No overdue loans.</div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm table-hover mb-0 align-middle">
                    <thead className="table-light">
                      <tr>
                        <th>Contact</th>
                        <th>Type</th>
                        <th>Due Date</th>
                        <th className="text-end">Remaining</th>
                      </tr>
                    </thead>
                    <tbody>
                      {overdueLoans.map((loan) => (
                        <tr key={loan.id}>
                          <td>
                            <Link to={`/loans/${loan.id}`} className="text-decoration-none fw-semibold">
                              {loan.contactName}
                            </Link>
                          </td>
                          <td>
                            <span className={`badge ${loan.type === 'LENT' ? 'text-bg-success' : 'text-bg-secondary'}`}>
                              {loan.type}
                            </span>
                          </td>
                          <td>
                            <div>{loan.dueDate}</div>
                            <small className="text-danger fw-semibold">
                              {loan.daysOverdue} day(s) overdue
                            </small>
                          </td>
                          <td className="text-end fw-semibold">{formatAmount(loan.remainingBalance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="card shadow-sm h-100 lt-stat-card">
            <div className="card-header bg-white d-flex justify-content-between align-items-center">
              <span className="fw-semibold">Upcoming Due Dates</span>
              <span className="badge text-bg-primary">{upcomingDueLoans.length}</span>
            </div>
            <div className="card-body p-0">
              {upcomingDueLoans.length === 0 ? (
                <div className="p-3 text-muted small">No upcoming due dates scheduled.</div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm table-hover mb-0 align-middle">
                    <thead className="table-light">
                      <tr>
                        <th>Contact</th>
                        <th>Status</th>
                        <th>Due Date</th>
                        <th className="text-end">Remaining</th>
                      </tr>
                    </thead>
                    <tbody>
                      {upcomingDueLoans.map((loan) => (
                        <tr key={loan.id}>
                          <td>
                            <div>
                              <Link to={`/loans/${loan.id}`} className="text-decoration-none fw-semibold">
                                {loan.contactName}
                              </Link>
                            </div>
                            <small className="text-muted">{loan.type}</small>
                          </td>
                          <td>
                            <span className={`badge ${statusBadgeClass(loan.status)}`}>
                              {loan.status}
                            </span>
                          </td>
                          <td>
                            <div>{loan.dueDate}</div>
                            <small className="text-muted">
                              {loan.daysUntilDue === 0
                                ? 'Due today'
                                : `In ${loan.daysUntilDue} day(s)`}
                            </small>
                          </td>
                          <td className="text-end fw-semibold">{formatAmount(loan.remainingBalance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* System Health Summary */}
      <div className="card shadow-sm lt-stat-card">
        <div className="card-body d-flex flex-wrap justify-content-between align-items-center gap-2 py-2">
          <div className="small text-muted">
            <strong>System Health:</strong>{' '}
            {healthState?.loading
              ? 'Checking...'
              : !healthResult?.reachable
                ? `API Unreachable (${healthResult?.error})`
                : `API ${healthResult.data?.status} | MySQL ${healthResult.data?.database?.status} (${healthResult.data?.database?.database || 'n/a'})`}
          </div>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={refreshHealth}
            disabled={healthState?.loading}
          >
            Re-check Health
          </button>
        </div>
      </div>
    </div>
  );
}

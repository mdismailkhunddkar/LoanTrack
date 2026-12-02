import { useOutletContext } from 'react-router-dom';

const SUMMARY_PLACEHOLDERS = [
  {
    title: 'Total Receivable',
    value: '—',
    subtitle: 'Placeholder (M6): Sum of active LENT balances',
    accent: 'border-start border-4 border-success',
  },
  {
    title: 'Total Payable',
    value: '—',
    subtitle: 'Placeholder (M6): Sum of active BORROWED balances',
    accent: 'border-start border-4 border-danger',
  },
  {
    title: 'Net Balance',
    value: '—',
    subtitle: 'Placeholder (M6): Receivable minus Payable',
    accent: 'border-start border-4 border-primary',
  },
  {
    title: 'Overdue Loans',
    value: '—',
    subtitle: 'Placeholder (M6): Unsettled loans past due date',
    accent: 'border-start border-4 border-warning',
  },
];

export default function DashboardPage() {
  const { healthState, refreshHealth } = useOutletContext();
  const result = healthState?.result;

  return (
    <div className="container-fluid px-0">
      <div className="alert alert-info d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2">
        <div>
          <strong>Foundation Mode (P0):</strong> Dashboard summary metrics and due-date tracking
          are placeholders until Authentication (M1), Loans (M3/M4), and Dashboard (M6) endpoints are built.
        </div>
        <span className="badge text-bg-info">Placeholder Metrics</span>
      </div>

      {/* Summary Placeholder Cards */}
      <div className="row g-3 mb-4">
        {SUMMARY_PLACEHOLDERS.map((card) => (
          <div key={card.title} className="col-12 col-sm-6 col-xl-3">
            <div className={`card shadow-sm h-100 lt-stat-card ${card.accent}`}>
              <div className="card-body">
                <div className="text-muted small fw-semibold text-uppercase">{card.title}</div>
                <div className="fs-3 fw-bold my-2 text-secondary">{card.value}</div>
                <div className="small text-muted">{card.subtitle}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="row g-3">
        {/* Live API & MySQL Health Card */}
        <div className="col-12 col-lg-6">
          <div className="card shadow-sm h-100 lt-stat-card">
            <div className="card-header bg-white d-flex justify-content-between align-items-center">
              <span className="fw-semibold">System &amp; Database Health (Live)</span>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={refreshHealth}
                disabled={healthState.loading}
              >
                Refresh
              </button>
            </div>
            <div className="card-body">
              {healthState.loading ? (
                <p className="text-muted mb-0">Checking GET /api/health...</p>
              ) : !result?.reachable ? (
                <div className="alert alert-danger mb-0">
                  <div className="fw-semibold">Backend API Unreachable</div>
                  <small>{result?.error || 'Start the Express server on port 5000.'}</small>
                </div>
              ) : (
                <div>
                  <dl className="row mb-0">
                    <dt className="col-sm-4">API Status</dt>
                    <dd className="col-sm-8">
                      <span
                        className={`badge ${
                          result.httpStatus === 200 ? 'text-bg-success' : 'text-bg-warning'
                        }`}
                      >
                        {result.data?.status} (HTTP {result.httpStatus})
                      </span>
                    </dd>

                    <dt className="col-sm-4">MySQL Status</dt>
                    <dd className="col-sm-8">
                      <span
                        className={`badge ${
                          result.data?.database?.status === 'connected'
                            ? 'text-bg-success'
                            : 'text-bg-danger'
                        }`}
                      >
                        {result.data?.database?.status || 'unknown'}
                      </span>
                    </dd>

                    <dt className="col-sm-4">Target Database</dt>
                    <dd className="col-sm-8">{result.data?.database?.database || 'Not configured'}</dd>

                    <dt className="col-sm-4">Checked At</dt>
                    <dd className="col-sm-8">{result.data?.timestamp || '—'}</dd>
                  </dl>

                  {result.data?.database?.error && (
                    <div className="alert alert-warning mt-3 mb-0">
                      <div className="fw-semibold">Database Diagnostic</div>
                      <small className="font-monospace">{result.data.database.error}</small>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Upcoming Due Dates Placeholder */}
        <div className="col-12 col-lg-6">
          <div className="card shadow-sm h-100 lt-stat-card">
            <div className="card-header bg-white d-flex justify-content-between align-items-center">
              <span className="fw-semibold">Upcoming &amp; Overdue Due Dates</span>
              <span className="badge text-bg-secondary">Placeholder (M6)</span>
            </div>
            <div className="card-body d-flex flex-column justify-content-center text-muted">
              <p className="mb-1">
                No loan records exist in this foundation build.
              </p>
              <small>
                Once M3 (Loans) and M6 (Dashboard) are implemented, upcoming and overdue loans for
                the authenticated user will be displayed here.
              </small>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


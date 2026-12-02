export default function PlaceholderPage({ title, moduleCode, summary, plannedFeatures }) {
  return (
    <div className="container-fluid px-0">
      <div className="card shadow-sm lt-stat-card">
        <div className="card-header bg-white d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div>
            <h2 className="h5 mb-0">{title}</h2>
            <small className="text-muted">Unimplemented Module Placeholder</small>
          </div>
          <span className="badge text-bg-secondary">Planned in {moduleCode}</span>
        </div>

        <div className="card-body">
          <div className="alert alert-secondary mb-3">
            <strong>Placeholder Route:</strong> {summary}
          </div>

          <h3 className="h6 fw-semibold">Planned Capabilities</h3>
          <ul className="mb-0 text-muted">
            {plannedFeatures.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}


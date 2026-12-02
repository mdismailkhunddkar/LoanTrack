import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { fetchHealthStatus } from '../services/api';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', moduleTag: 'M6' },
  { to: '/contacts', label: 'Contacts', moduleTag: 'M2' },
  { to: '/loans', label: 'Loans', moduleTag: 'M3 / M4' },
  { to: '/transactions', label: 'Transactions', moduleTag: 'M5' },
  { to: '/reports', label: 'Reports', moduleTag: 'M7' },
  { to: '/profile', label: 'Profile', moduleTag: 'M1' },
];

function SidebarContent({ onNavigate }) {
  return (
    <div className="d-flex flex-column h-100 p-3">
      <div className="pb-3 mb-3 border-bottom border-light border-opacity-25">
        <div className="d-flex align-items-center justify-content-between">
          <span className="fs-5 fw-bold text-white">LoanTrack</span>
          <span className="badge text-bg-secondary lt-placeholder-badge">P0 Shell</span>
        </div>
        <small className="text-light text-opacity-75 d-block mt-1">
          Personal Loan Management
        </small>
      </div>

      <nav aria-label="Primary navigation" className="nav flex-column gap-1 flex-grow-1">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={onNavigate}
            className={({ isActive }) =>
              `nav-link d-flex align-items-center justify-content-between ${isActive ? 'active' : ''}`
            }
          >
            <span>{item.label}</span>
            <span className="badge bg-light bg-opacity-10 text-light lt-placeholder-badge">
              {item.moduleTag}
            </span>
          </NavLink>
        ))}
      </nav>

      <div className="pt-3 mt-3 border-top border-light border-opacity-25">
        <small className="text-light text-opacity-75 d-block">
          Auth (M1) not yet enabled. Records remain private per user once implemented.
        </small>
      </div>
    </div>
  );
}

function getStatusBadge(healthState) {
  if (healthState.loading) {
    return { className: 'text-bg-secondary', text: 'API: Checking...' };
  }
  if (!healthState.result?.reachable) {
    return { className: 'text-bg-danger', text: 'API: Offline' };
  }
  if (healthState.result.httpStatus === 200) {
    return { className: 'text-bg-success', text: 'API & MySQL: Connected' };
  }
  return { className: 'text-bg-warning', text: 'API: Up | MySQL: Disconnected' };
}

export default function Layout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [healthState, setHealthState] = useState({
    loading: true,
    result: null,
  });

  const refreshHealth = async () => {
    setHealthState((prev) => ({ ...prev, loading: true }));
    const result = await fetchHealthStatus();
    setHealthState({ loading: false, result });
  };

  useEffect(() => {
    refreshHealth();
  }, []);

  const badge = getStatusBadge(healthState);

  return (
    <div className="lt-shell d-flex">
      {/* Desktop Sidebar */}
      <aside className="lt-sidebar d-none d-lg-block">
        <SidebarContent />
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="d-lg-none position-fixed top-0 start-0 w-100 h-100"
          style={{ zIndex: 1050, backgroundColor: 'rgba(0,0,0,0.45)' }}
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="lt-sidebar h-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="d-flex justify-content-end p-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-light"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
              >
                Close
              </button>
            </div>
            <SidebarContent onNavigate={() => setMobileMenuOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-grow-1 d-flex flex-column min-vh-100">
        <header className="lt-topbar px-3 px-md-4 py-3 d-flex align-items-center justify-content-between gap-2">
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-lg-none"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              Menu
            </button>
            <div>
              <h1 className="h5 mb-0 fw-semibold text-dark">LoanTrack Workspace</h1>
              <small className="text-muted">P0 Foundation — Live Health &amp; Route Shell</small>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            <span className={`badge ${badge.className}`}>{badge.text}</span>
            <button
              type="button"
              className="btn btn-outline-primary btn-sm"
              onClick={refreshHealth}
              disabled={healthState.loading}
            >
              {healthState.loading ? 'Checking...' : 'Check Health'}
            </button>
          </div>
        </header>

        <main className="flex-grow-1 p-3 p-md-4">
          <Outlet context={{ healthState, refreshHealth }} />
        </main>
      </div>
    </div>
  );
}


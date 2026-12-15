import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchHealthStatus } from '../services/api';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard' },
  { to: '/contacts', label: 'Contacts' },
  { to: '/loans', label: 'Loans & Repayments' },
  { to: '/transactions', label: 'Transactions' },
  { to: '/reports', label: 'Reports (CSV)' },
  { to: '/profile', label: 'Profile' },
];

function SidebarContent({ user, onNavigate, onLogout }) {
  return (
    <div className="d-flex flex-column h-100 p-3">
      <div className="pb-3 mb-3 border-bottom border-light border-opacity-25">
        <span className="fs-5 fw-bold text-white d-block">LoanTrack</span>
        <small className="text-light text-opacity-75 d-block">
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
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="pt-3 mt-3 border-top border-light border-opacity-25">
        <div className="small text-white fw-semibold text-truncate">{user?.fullName}</div>
        <div className="small text-light text-opacity-75 text-truncate mb-2">{user?.email}</div>
        <button
          type="button"
          className="btn btn-outline-light btn-sm w-100"
          onClick={onLogout}
        >
          Log Out
        </button>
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
  const { user, logout } = useAuth();
  const navigate = useNavigate();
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

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const badge = getStatusBadge(healthState);

  return (
    <div className="lt-shell d-flex">
      <aside className="lt-sidebar d-none d-lg-block">
        <SidebarContent user={user} onLogout={handleLogout} />
      </aside>

      {mobileMenuOpen && (
        <div
          className="d-lg-none position-fixed top-0 start-0 w-100 h-100"
          style={{ zIndex: 1050, backgroundColor: 'rgba(0,0,0,0.45)' }}
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside className="lt-sidebar h-100" onClick={(e) => e.stopPropagation()}>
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
            <SidebarContent
              user={user}
              onNavigate={() => setMobileMenuOpen(false)}
              onLogout={handleLogout}
            />
          </aside>
        </div>
      )}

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
              <small className="text-muted">Private Personal Ledger</small>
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

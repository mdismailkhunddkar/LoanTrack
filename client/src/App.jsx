import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import PlaceholderPage from './pages/PlaceholderPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<DashboardPage />} />

          <Route
            path="contacts"
            element={
              <PlaceholderPage
                title="Contacts"
                moduleCode="M2"
                summary="Contact management UI and API endpoints are not implemented yet."
                plannedFeatures={[
                  'Create, view, edit, and delete personal contacts scoped to the logged-in user.',
                  'Search contacts by name, phone, or email.',
                  'Prevent cross-user access to contact records.',
                ]}
              />
            }
          />

          <Route
            path="loans"
            element={
              <PlaceholderPage
                title="Loans & Repayments"
                moduleCode="M3 & M4"
                summary="Loan tracking and repayment recording are not implemented yet."
                plannedFeatures={[
                  'Record money lent (LENT) and borrowed (BORROWED) with due dates.',
                  'Record full or partial repayments with automatic remaining balance and status updates.',
                  'Reject any repayment greater than the outstanding balance.',
                ]}
              />
            }
          />

          <Route
            path="transactions"
            element={
              <PlaceholderPage
                title="Transaction History & Search"
                moduleCode="M5"
                summary="Transaction history and multi-criteria filtering are not implemented yet."
                plannedFeatures={[
                  'View chronological loan and repayment activity.',
                  'Search by contact and filter by date range, type (LENT/BORROWED), and status.',
                ]}
              />
            }
          />

          <Route
            path="reports"
            element={
              <PlaceholderPage
                title="Reports & Export"
                moduleCode="M7"
                summary="CSV / PDF export is a post-MVP module and is not implemented yet."
                plannedFeatures={[
                  'Export filtered loan and repayment summaries as CSV or PDF.',
                ]}
              />
            }
          />

          <Route
            path="profile"
            element={
              <PlaceholderPage
                title="Authentication & Profile"
                moduleCode="M1"
                summary="Registration, login, logout, and profile editing are not implemented yet."
                plannedFeatures={[
                  'User registration and login with bcrypt password hashing and JWT tokens.',
                  'View and update user profile details.',
                  'Strict per-user isolation across all routes.',
                ]}
              />
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}


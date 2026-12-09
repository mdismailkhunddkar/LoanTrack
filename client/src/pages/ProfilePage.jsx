import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { authApi, extractApiError } from '../services/api';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    email: user?.email || '',
    phone: user?.phone || '',
    currentPassword: '',
    newPassword: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (form.newPassword && form.newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
      };
      if (form.newPassword) {
        payload.currentPassword = form.currentPassword;
        payload.newPassword = form.newPassword;
      }

      const data = await authApi.updateProfile(payload);
      setUser(data.user);
      setForm((prev) => ({ ...prev, currentPassword: '', newPassword: '' }));
      setSuccess('Profile updated.');
    } catch (err) {
      setError(extractApiError(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container-fluid px-0">
      <div className="row">
        <div className="col-12 col-lg-7">
          <div className="card shadow-sm lt-stat-card">
            <div className="card-header bg-white">
              <h2 className="h5 mb-0">Profile Settings</h2>
            </div>
            <div className="card-body">
              {error && <div className="alert alert-danger py-2 small">{error}</div>}
              {success && <div className="alert alert-success py-2 small">{success}</div>}

              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label htmlFor="profileName" className="form-label">Full Name</label>
                  <input
                    id="profileName"
                    name="fullName"
                    type="text"
                    className="form-control"
                    value={form.fullName}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="mb-3">
                  <label htmlFor="profileEmail" className="form-label">Email Address</label>
                  <input
                    id="profileEmail"
                    name="email"
                    type="email"
                    className="form-control"
                    value={form.email}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="mb-3">
                  <label htmlFor="profilePhone" className="form-label">Phone</label>
                  <input
                    id="profilePhone"
                    name="phone"
                    type="text"
                    className="form-control"
                    value={form.phone}
                    onChange={handleChange}
                  />
                </div>

                <hr className="my-4" />
                <h3 className="h6 fw-semibold mb-3">Change Password (Optional)</h3>

                <div className="mb-3">
                  <label htmlFor="currentPassword" className="form-label">Current Password</label>
                  <input
                    id="currentPassword"
                    name="currentPassword"
                    type="password"
                    className="form-control"
                    value={form.currentPassword}
                    onChange={handleChange}
                    autoComplete="current-password"
                  />
                </div>

                <div className="mb-3">
                  <label htmlFor="newPassword" className="form-label">New Password</label>
                  <input
                    id="newPassword"
                    name="newPassword"
                    type="password"
                    className="form-control"
                    value={form.newPassword}
                    onChange={handleChange}
                    autoComplete="new-password"
                  />
                </div>

                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


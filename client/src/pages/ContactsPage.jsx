import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { contactsApi, extractApiError } from '../services/api';
import { formatAmount } from '../utils/formatters';

const EMPTY_FORM = {
  fullName: '',
  phone: '',
  email: '',
  notes: '',
};

export default function ContactsPage() {
  const [contacts, setContacts] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadContacts = useCallback(async (query = '') => {
    setLoading(true);
    setError('');
    try {
      const data = await contactsApi.list(query ? { search: query } : {});
      setContacts(data.contacts || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load contacts.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContacts(search);
  }, [loadContacts, search]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setSaving(true);

    const payload = {
      fullName: form.fullName.trim(),
      phone: form.phone.trim() || null,
      email: form.email.trim() || null,
      notes: form.notes.trim() || null,
    };

    try {
      if (editingId) {
        await contactsApi.update(editingId, payload);
        setFeedback('Contact updated.');
      } else {
        await contactsApi.create(payload);
        setFeedback('Contact created.');
      }
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadContacts(search);
    } catch (err) {
      setError(extractApiError(err, 'Failed to save contact.'));
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (contact) => {
    setError('');
    setFeedback('');
    setEditingId(contact.id);
    setForm({
      fullName: contact.fullName || '',
      phone: contact.phone || '',
      email: contact.email || '',
      notes: contact.notes || '',
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleDelete = async (contact) => {
    if (!window.confirm(`Delete contact "${contact.fullName}"?`)) {
      return;
    }
    setError('');
    setFeedback('');
    try {
      await contactsApi.remove(contact.id);
      setFeedback('Contact deleted.');
      if (editingId === contact.id) {
        cancelEdit();
      }
      await loadContacts(search);
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete contact.'));
    }
  };

  return (
    <div className="container-fluid px-0">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h2 className="h4 mb-0">Contacts</h2>
          <small className="text-muted">People you lend money to or borrow from</small>
        </div>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}
      {feedback && <div className="alert alert-success py-2">{feedback}</div>}

      <div className="row g-3">
        <div className="col-12 col-lg-4">
          <div className="card shadow-sm lt-stat-card">
            <div className="card-header bg-white fw-semibold">
              {editingId ? 'Edit Contact' : 'Add New Contact'}
            </div>
            <div className="card-body">
              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label htmlFor="contactName" className="form-label">Full Name *</label>
                  <input
                    id="contactName"
                    type="text"
                    className="form-control"
                    value={form.fullName}
                    onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                    required
                  />
                </div>

                <div className="mb-3">
                  <label htmlFor="contactPhone" className="form-label">Phone</label>
                  <input
                    id="contactPhone"
                    type="text"
                    className="form-control"
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  />
                </div>

                <div className="mb-3">
                  <label htmlFor="contactEmail" className="form-label">Email</label>
                  <input
                    id="contactEmail"
                    type="email"
                    className="form-control"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  />
                </div>

                <div className="mb-3">
                  <label htmlFor="contactNotes" className="form-label">Notes</label>
                  <textarea
                    id="contactNotes"
                    rows={2}
                    className="form-control"
                    value={form.notes}
                    onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  />
                </div>

                <div className="d-flex gap-2">
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : editingId ? 'Update Contact' : 'Create Contact'}
                  </button>
                  {editingId && (
                    <button type="button" className="btn btn-outline-secondary" onClick={cancelEdit}>
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-8">
          <div className="card shadow-sm lt-stat-card">
            <div className="card-header bg-white d-flex flex-wrap justify-content-between align-items-center gap-2">
              <span className="fw-semibold">Your Contacts ({contacts.length})</span>
              <input
                type="search"
                className="form-control form-control-sm"
                style={{ maxWidth: '260px' }}
                placeholder="Search name, phone, email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="card-body p-0">
              {loading ? (
                <div className="p-3 text-muted small">Loading contacts...</div>
              ) : contacts.length === 0 ? (
                <div className="p-3 text-muted small">No contacts found.</div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover mb-0 align-middle">
                    <thead className="table-light">
                      <tr>
                        <th>Name</th>
                        <th>Phone</th>
                        <th>Loans</th>
                        <th className="text-end">Net Balance</th>
                        <th className="text-end">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {contacts.map((contact) => {
                        const netNum = Number(contact.netBalance || 0);
                        return (
                          <tr key={contact.id}>
                            <td>
                              <Link
                                to={`/contacts/${contact.id}`}
                                className="fw-semibold text-decoration-none"
                              >
                                {contact.fullName}
                              </Link>
                              {contact.email && (
                                <div className="small text-muted">{contact.email}</div>
                              )}
                              {contact.notes && <small className="text-muted">{contact.notes}</small>}
                            </td>
                            <td>{contact.phone || '—'}</td>
                            <td>
                              <span className="badge text-bg-light border">
                                {contact.loanCount ?? 0}
                              </span>
                            </td>
                            <td
                              className={`text-end fw-semibold ${
                                netNum > 0
                                  ? 'text-success'
                                  : netNum < 0
                                    ? 'text-danger'
                                    : 'text-muted'
                              }`}
                            >
                              {formatAmount(contact.netBalance || 0)}
                            </td>
                            <td className="text-end">
                              <div className="btn-group btn-group-sm">
                                <Link
                                  to={`/contacts/${contact.id}`}
                                  className="btn btn-outline-secondary"
                                >
                                  View
                                </Link>
                                <button
                                  type="button"
                                  className="btn btn-outline-primary"
                                  onClick={() => startEdit(contact)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline-danger"
                                  onClick={() => handleDelete(contact)}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


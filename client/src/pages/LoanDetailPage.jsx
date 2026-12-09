import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { contactsApi, extractApiError, loansApi } from '../services/api';
import { formatAmount, getTodayIso, statusBadgeClass } from '../utils/formatters';

export default function LoanDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [detail, setDetail] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Edit Loan state
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    contactId: '',
    type: 'LENT',
    principalAmount: '',
    loanDate: '',
    dueDate: '',
    notes: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Repayment state
  const [repayForm, setRepayForm] = useState({
    amount: '',
    paymentDate: getTodayIso(),
    notes: '',
  });
  const [repayError, setRepayError] = useState('');
  const [savingRepay, setSavingRepay] = useState(false);
  const [sendingReminder, setSendingReminder] = useState(false);

  const loadLoan = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [loanRes, contactsRes] = await Promise.all([
        loansApi.get(id),
        contactsApi.list(),
      ]);
      setDetail(loanRes);
      setContacts(contactsRes.contacts || []);
      const l = loanRes.loan;
      setEditForm({
        contactId: String(l.contactId),
        type: l.type,
        principalAmount: l.principalAmount,
        loanDate: l.loanDate,
        dueDate: l.dueDate || '',
        notes: l.notes || '',
      });
    } catch (err) {
      setError(extractApiError(err, 'Failed to load loan details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadLoan();
  }, [loadLoan]);

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setSavingEdit(true);
    try {
      await loansApi.update(id, {
        contactId: Number(editForm.contactId),
        type: editForm.type,
        principalAmount: editForm.principalAmount,
        loanDate: editForm.loanDate,
        dueDate: editForm.dueDate || null,
        notes: editForm.notes.trim() || null,
      });
      setEditing(false);
      setFeedback('Loan updated.');
      await loadLoan();
    } catch (err) {
      setError(extractApiError(err, 'Failed to update loan.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteLoan = async () => {
    if (!detail?.loan) return;
    if (!window.confirm(`Delete this ${detail.loan.type} loan with ${detail.loan.contactName}?`)) {
      return;
    }
    try {
      await loansApi.remove(id);
      navigate('/loans', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete loan.'));
    }
  };

  const handleAddRepayment = async (e) => {
    e.preventDefault();
    if (!detail?.loan) return;
    const entered = Number(repayForm.amount);
    const remaining = Number(detail.loan.remainingBalance);

    setRepayError('');
    setFeedback('');
    if (!Number.isFinite(entered) || entered <= 0) {
      setRepayError('Repayment amount must be greater than 0.');
      return;
    }
    if (entered > remaining) {
      setRepayError(
        `Repayment (${formatAmount(entered)}) cannot exceed outstanding balance (${formatAmount(remaining)}).`
      );
      return;
    }

    setSavingRepay(true);
    try {
      await loansApi.addRepayment(id, {
        amount: repayForm.amount,
        paymentDate: repayForm.paymentDate,
        notes: repayForm.notes.trim() || null,
      });
      setRepayForm({ amount: '', paymentDate: getTodayIso(), notes: '' });
      setFeedback('Repayment recorded.');
      await loadLoan();
    } catch (err) {
      setRepayError(extractApiError(err, 'Failed to record repayment.'));
    } finally {
      setSavingRepay(false);
    }
  };

  const handleDeleteRepayment = async (repaymentId) => {
    if (!window.confirm('Delete this repayment and restore the loan balance?')) {
      return;
    }
    setRepayError('');
    setFeedback('');
    try {
      await loansApi.deleteRepayment(repaymentId);
      setFeedback('Repayment deleted and balance restored.');
      await loadLoan();
    } catch (err) {
      setRepayError(extractApiError(err, 'Failed to delete repayment.'));
    }
  };

  const handleSendReminder = async () => {
    setError('');
    setFeedback('');
    setSendingReminder(true);
    try {
      const data = await loansApi.sendReminder(id);
      setFeedback(data.message || 'Email reminder sent.');
    } catch (err) {
      setError(extractApiError(err, 'Failed to send email reminder.'));
    } finally {
      setSendingReminder(false);
    }
  };

  if (loading) {
    return <div className="text-muted small">Loading loan details...</div>;
  }

  if (error && !detail) {
    return (
      <div>
        <div className="alert alert-danger">{error}</div>
        <Link to="/loans" className="btn btn-outline-secondary btn-sm">
          Back to Loans
        </Link>
      </div>
    );
  }

  const loan = detail.loan;
  const repayments = detail.repayments || [];
  const principalNum = Number(loan.principalAmount);
  const paidNum = Number(loan.paidAmount);
  const paidPercent = principalNum > 0 ? Math.min(100, Math.round((paidNum / principalNum) * 100)) : 0;

  return (
    <div className="container-fluid px-0">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <div className="no-print mb-1">
            <Link to="/loans" className="small text-decoration-none">
              &larr; Back to Loans
            </Link>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <h2 className="h4 mb-0">
              Loan #{loan.id} —{' '}
              <Link to={`/contacts/${loan.contactId}`} className="text-decoration-none">
                {loan.contactName}
              </Link>
            </h2>
            <span className={`badge ${loan.type === 'LENT' ? 'text-bg-success' : 'text-bg-secondary'}`}>
              {loan.type}
            </span>
            <span className={`badge ${statusBadgeClass(loan.status)}`}>{loan.status}</span>
            {loan.isOverdue && <span className="badge text-bg-danger">OVERDUE</span>}
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2 no-print">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleSendReminder}
            disabled={sendingReminder || loan.status === 'SETTLED'}
            title={
              loan.status === 'SETTLED'
                ? 'Settled loans do not need reminders'
                : 'Send reminder to your registered email address'
            }
          >
            {sendingReminder ? 'Sending Reminder...' : 'Send Email Reminder'}
          </button>
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={() => setEditing((v) => !v)}
          >
            {editing ? 'Close Edit' : 'Edit Loan'}
          </button>
          <button
            type="button"
            className="btn btn-outline-danger btn-sm"
            onClick={handleDeleteLoan}
          >
            Delete Loan
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}
      {feedback && <div className="alert alert-success py-2">{feedback}</div>}

      <div className="row g-3">
        {/* Left: Summary & Edit Form */}
        <div className="col-12 col-lg-6">
          <div className="card shadow-sm lt-stat-card mb-3">
            <div className="card-header bg-white fw-semibold">Loan Overview</div>
            <div className="card-body">
              <div className="row g-3 mb-3">
                <div className="col-4">
                  <div className="text-muted small">Principal</div>
                  <div className="fs-5 fw-bold">{formatAmount(loan.principalAmount)}</div>
                </div>
                <div className="col-4">
                  <div className="text-muted small">Paid</div>
                  <div className="fs-5 fw-bold text-success">{formatAmount(loan.paidAmount)}</div>
                </div>
                <div className="col-4">
                  <div className="text-muted small">Remaining</div>
                  <div className="fs-5 fw-bold text-primary">{formatAmount(loan.remainingBalance)}</div>
                </div>
              </div>

              <div className="mb-3">
                <div className="d-flex justify-content-between small text-muted mb-1">
                  <span>Repayment Progress</span>
                  <span>{paidPercent}%</span>
                </div>
                <div className="progress" style={{ height: '10px' }}>
                  <div
                    className={`progress-bar ${loan.status === 'SETTLED' ? 'bg-success' : ''}`}
                    role="progressbar"
                    style={{ width: `${paidPercent}%` }}
                    aria-valuenow={paidPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  />
                </div>
              </div>

              <dl className="row mb-0 small">
                <dt className="col-sm-4 text-muted">Contact</dt>
                <dd className="col-sm-8">
                  <Link to={`/contacts/${loan.contactId}`}>{loan.contactName}</Link>
                  {loan.contactPhone ? ` (${loan.contactPhone})` : ''}
                </dd>

                <dt className="col-sm-4 text-muted">Loan Date</dt>
                <dd className="col-sm-8">{loan.loanDate}</dd>

                <dt className="col-sm-4 text-muted">Due Date</dt>
                <dd className="col-sm-8">{loan.dueDate || 'Not set'}</dd>

                <dt className="col-sm-4 text-muted">Notes</dt>
                <dd className="col-sm-8 mb-0">{loan.notes || '—'}</dd>
              </dl>
            </div>
          </div>

          {editing && (
            <div className="card shadow-sm lt-stat-card">
              <div className="card-header bg-white fw-semibold">Edit Loan</div>
              <div className="card-body">
                <form onSubmit={handleSaveEdit}>
                  <div className="mb-3">
                    <label className="form-label">Contact *</label>
                    <select
                      className="form-select"
                      value={editForm.contactId}
                      onChange={(e) => setEditForm((p) => ({ ...p, contactId: e.target.value }))}
                      required
                    >
                      {contacts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="row g-2 mb-3">
                    <div className="col-6">
                      <label className="form-label">Type *</label>
                      <select
                        className="form-select"
                        value={editForm.type}
                        onChange={(e) => setEditForm((p) => ({ ...p, type: e.target.value }))}
                      >
                        <option value="LENT">LENT</option>
                        <option value="BORROWED">BORROWED</option>
                      </select>
                    </div>
                    <div className="col-6">
                      <label className="form-label">Principal Amount *</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        className="form-control"
                        value={editForm.principalAmount}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, principalAmount: e.target.value }))
                        }
                        required
                      />
                    </div>
                  </div>
                  <div className="row g-2 mb-3">
                    <div className="col-6">
                      <label className="form-label">Loan Date *</label>
                      <input
                        type="date"
                        className="form-control"
                        value={editForm.loanDate}
                        onChange={(e) => setEditForm((p) => ({ ...p, loanDate: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label">Due Date</label>
                      <input
                        type="date"
                        className="form-control"
                        value={editForm.dueDate}
                        onChange={(e) => setEditForm((p) => ({ ...p, dueDate: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Notes</label>
                    <textarea
                      rows={2}
                      className="form-control"
                      value={editForm.notes}
                      onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))}
                    />
                  </div>
                  <div className="d-flex gap-2">
                    <button type="submit" className="btn btn-primary btn-sm" disabled={savingEdit}>
                      {savingEdit ? 'Saving...' : 'Save Changes'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => setEditing(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>

        {/* Right: Record Repayment & History */}
        <div className="col-12 col-lg-6">
          <div className="card shadow-sm lt-stat-card">
            <div className="card-header bg-white fw-semibold">
              Repayments ({repayments.length})
            </div>
            <div className="card-body">
              {repayError && <div className="alert alert-danger py-2 small">{repayError}</div>}

              {loan.status !== 'SETTLED' ? (
                <form onSubmit={handleAddRepayment} className="mb-4 no-print">
                  <div className="row g-2 mb-2">
                    <div className="col-6">
                      <label htmlFor="detailRepayAmount" className="form-label small mb-1">
                        {loan.type === 'LENT' ? 'Amount Received *' : 'Amount Paid *'}
                      </label>
                      <input
                        id="detailRepayAmount"
                        type="number"
                        step="0.01"
                        min="0.01"
                        max={loan.remainingBalance}
                        className="form-control"
                        value={repayForm.amount}
                        onChange={(e) => setRepayForm((p) => ({ ...p, amount: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label htmlFor="detailRepayDate" className="form-label small mb-1">
                        Payment Date *
                      </label>
                      <input
                        id="detailRepayDate"
                        type="date"
                        className="form-control"
                        value={repayForm.paymentDate}
                        onChange={(e) =>
                          setRepayForm((p) => ({ ...p, paymentDate: e.target.value }))
                        }
                        required
                      />
                    </div>
                  </div>
                  <div className="mb-2">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Optional repayment note"
                      value={repayForm.notes}
                      onChange={(e) => setRepayForm((p) => ({ ...p, notes: e.target.value }))}
                    />
                  </div>
                  <button type="submit" className="btn btn-success w-100" disabled={savingRepay}>
                    {savingRepay ? 'Recording...' : 'Record Repayment'}
                  </button>
                </form>
              ) : (
                <div className="alert alert-success py-2 small mb-4">
                  This loan is fully settled.
                </div>
              )}

              <h3 className="h6 fw-semibold">Repayment History</h3>
              {repayments.length === 0 ? (
                <div className="text-muted small">No repayments recorded yet.</div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Date</th>
                        <th className="text-end">Amount</th>
                        <th>Notes</th>
                        <th className="text-end no-print">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {repayments.map((r) => (
                        <tr key={r.id}>
                          <td>{r.paymentDate}</td>
                          <td className="text-end fw-semibold">{formatAmount(r.amount)}</td>
                          <td className="text-muted small">{r.notes || '—'}</td>
                          <td className="text-end no-print">
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm"
                              onClick={() => handleDeleteRepayment(r.id)}
                            >
                              Undo
                            </button>
                          </td>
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
    </div>
  );
}


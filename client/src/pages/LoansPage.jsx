import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { contactsApi, extractApiError, loansApi } from '../services/api';
import { formatAmount, getTodayIso, statusBadgeClass } from '../utils/formatters';

function createInitialLoanForm() {
  return {
    contactId: '',
    type: 'LENT',
    principalAmount: '',
    loanDate: getTodayIso(),
    dueDate: '',
    notes: '',
  };
}

export default function LoansPage() {
  const [contacts, setContacts] = useState([]);
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Filters
  const [filters, setFilters] = useState({
    search: '',
    type: '',
    status: '',
    from: '',
    to: '',
  });

  // Create/Edit Loan Form
  const [editingLoanId, setEditingLoanId] = useState(null);
  const [loanForm, setLoanForm] = useState(createInitialLoanForm);
  const [savingLoan, setSavingLoan] = useState(false);

  // Selected Loan for Repayments (M4)
  const [selectedLoanDetail, setSelectedLoanDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [repaymentForm, setRepaymentForm] = useState({
    amount: '',
    paymentDate: getTodayIso(),
    notes: '',
  });
  const [repaymentError, setRepaymentError] = useState('');
  const [savingRepayment, setSavingRepayment] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const cleanParams = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => value !== '')
      );
      const [loansRes, contactsRes] = await Promise.all([
        loansApi.list(cleanParams),
        contactsApi.list(),
      ]);
      setLoans(loansRes.loans || []);
      setContacts(contactsRes.contacts || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load loans.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openLoanDetail = async (loanId) => {
    setLoadingDetail(true);
    setRepaymentError('');
    try {
      const data = await loansApi.get(loanId);
      setSelectedLoanDetail(data);
      setRepaymentForm({
        amount: '',
        paymentDate: getTodayIso(),
        notes: '',
      });
    } catch (err) {
      setError(extractApiError(err, 'Failed to load loan repayment details.'));
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSaveLoan = async (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setSavingLoan(true);

    const payload = {
      contactId: Number(loanForm.contactId),
      type: loanForm.type,
      principalAmount: loanForm.principalAmount,
      loanDate: loanForm.loanDate,
      dueDate: loanForm.dueDate || null,
      notes: loanForm.notes.trim() || null,
    };

    try {
      if (editingLoanId) {
        await loansApi.update(editingLoanId, payload);
        setFeedback('Loan updated.');
        if (selectedLoanDetail?.loan?.id === editingLoanId) {
          await openLoanDetail(editingLoanId);
        }
      } else {
        await loansApi.create(payload);
        setFeedback('Loan recorded.');
      }
      setEditingLoanId(null);
      setLoanForm(createInitialLoanForm());
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Failed to save loan.'));
    } finally {
      setSavingLoan(false);
    }
  };

  const startEditLoan = (loan) => {
    setError('');
    setFeedback('');
    setEditingLoanId(loan.id);
    setLoanForm({
      contactId: String(loan.contactId),
      type: loan.type,
      principalAmount: loan.principalAmount,
      loanDate: loan.loanDate,
      dueDate: loan.dueDate || '',
      notes: loan.notes || '',
    });
  };

  const cancelEditLoan = () => {
    setEditingLoanId(null);
    setLoanForm(createInitialLoanForm());
  };

  const handleDeleteLoan = async (loan) => {
    if (!window.confirm(`Delete ${loan.type} loan with ${loan.contactName}?`)) {
      return;
    }
    setError('');
    setFeedback('');
    try {
      await loansApi.remove(loan.id);
      setFeedback('Loan deleted.');
      if (selectedLoanDetail?.loan?.id === loan.id) {
        setSelectedLoanDetail(null);
      }
      if (editingLoanId === loan.id) {
        cancelEditLoan();
      }
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete loan.'));
    }
  };

  const handleAddRepayment = async (e) => {
    e.preventDefault();
    if (!selectedLoanDetail?.loan) return;

    const activeLoan = selectedLoanDetail.loan;
    const entered = Number(repaymentForm.amount);
    const remaining = Number(activeLoan.remainingBalance);

    setRepaymentError('');
    if (!Number.isFinite(entered) || entered <= 0) {
      setRepaymentError('Repayment amount must be greater than 0.');
      return;
    }
    if (entered > remaining) {
      setRepaymentError(
        `Repayment (${formatAmount(entered)}) cannot exceed outstanding balance (${formatAmount(remaining)}).`
      );
      return;
    }

    setSavingRepayment(true);
    try {
      await loansApi.addRepayment(activeLoan.id, {
        amount: repaymentForm.amount,
        paymentDate: repaymentForm.paymentDate,
        notes: repaymentForm.notes.trim() || null,
      });
      setFeedback('Repayment recorded.');
      await Promise.all([openLoanDetail(activeLoan.id), loadData()]);
    } catch (err) {
      setRepaymentError(extractApiError(err, 'Failed to record repayment.'));
    } finally {
      setSavingRepayment(false);
    }
  };

  const handleDeleteRepayment = async (repaymentId) => {
    if (!selectedLoanDetail?.loan) return;
    if (!window.confirm('Delete this repayment and restore the loan balance?')) {
      return;
    }
    setRepaymentError('');
    try {
      await loansApi.deleteRepayment(repaymentId);
      setFeedback('Repayment deleted and loan balance restored.');
      await Promise.all([openLoanDetail(selectedLoanDetail.loan.id), loadData()]);
    } catch (err) {
      setRepaymentError(extractApiError(err, 'Failed to delete repayment.'));
    }
  };

  return (
    <div className="container-fluid px-0">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h2 className="h4 mb-0">Loans &amp; Repayments</h2>
          <small className="text-muted">Record money lent or borrowed and track partial/full repayments</small>
        </div>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}
      {feedback && <div className="alert alert-success py-2">{feedback}</div>}

      <div className="row g-3">
        {/* Left: Create/Edit Loan Form */}
        <div className="col-12 col-xl-4">
          <div className="card shadow-sm lt-stat-card mb-3">
            <div className="card-header bg-white fw-semibold">
              {editingLoanId ? 'Edit Loan' : 'Record New Loan'}
            </div>
            <div className="card-body">
              {contacts.length === 0 ? (
                <div className="alert alert-warning mb-0 small">
                  Create at least one contact first on the{' '}
                  <Link to="/contacts">Contacts page</Link> before recording a loan.
                </div>
              ) : (
                <form onSubmit={handleSaveLoan}>
                  <div className="mb-3">
                    <label htmlFor="loanContact" className="form-label">Contact *</label>
                    <select
                      id="loanContact"
                      className="form-select"
                      value={loanForm.contactId}
                      onChange={(e) => setLoanForm((p) => ({ ...p, contactId: e.target.value }))}
                      required
                    >
                      <option value="">Select contact...</option>
                      {contacts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.fullName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="row g-2 mb-3">
                    <div className="col-6">
                      <label htmlFor="loanType" className="form-label">Type *</label>
                      <select
                        id="loanType"
                        className="form-select"
                        value={loanForm.type}
                        onChange={(e) => setLoanForm((p) => ({ ...p, type: e.target.value }))}
                      >
                        <option value="LENT">LENT</option>
                        <option value="BORROWED">BORROWED</option>
                      </select>
                    </div>
                    <div className="col-6">
                      <label htmlFor="loanAmount" className="form-label">Amount *</label>
                      <input
                        id="loanAmount"
                        type="number"
                        step="0.01"
                        min="0.01"
                        className="form-control"
                        value={loanForm.principalAmount}
                        onChange={(e) => setLoanForm((p) => ({ ...p, principalAmount: e.target.value }))}
                        required
                      />
                    </div>
                  </div>

                  <div className="row g-2 mb-3">
                    <div className="col-6">
                      <label htmlFor="loanDate" className="form-label">Loan Date *</label>
                      <input
                        id="loanDate"
                        type="date"
                        className="form-control"
                        value={loanForm.loanDate}
                        onChange={(e) => setLoanForm((p) => ({ ...p, loanDate: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label htmlFor="dueDate" className="form-label">Due Date</label>
                      <input
                        id="dueDate"
                        type="date"
                        className="form-control"
                        value={loanForm.dueDate}
                        onChange={(e) => setLoanForm((p) => ({ ...p, dueDate: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label htmlFor="loanNotes" className="form-label">Notes</label>
                    <textarea
                      id="loanNotes"
                      rows={2}
                      className="form-control"
                      value={loanForm.notes}
                      onChange={(e) => setLoanForm((p) => ({ ...p, notes: e.target.value }))}
                    />
                  </div>

                  <div className="d-flex gap-2">
                    <button type="submit" className="btn btn-primary" disabled={savingLoan}>
                      {savingLoan ? 'Saving...' : editingLoanId ? 'Update Loan' : 'Save Loan'}
                    </button>
                    {editingLoanId && (
                      <button type="button" className="btn btn-outline-secondary" onClick={cancelEditLoan}>
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Repayment Panel (M4) */}
          {(loadingDetail || selectedLoanDetail) && (
            <div className="card shadow-sm lt-stat-card border-primary">
              <div className="card-header bg-white d-flex justify-content-between align-items-center">
                <span className="fw-semibold">
                  Repayments — {selectedLoanDetail?.loan?.contactName || 'Loading...'}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setSelectedLoanDetail(null)}
                >
                  Close
                </button>
              </div>
              <div className="card-body">
                {loadingDetail ? (
                  <div className="text-muted small">Loading repayment history...</div>
                ) : (
                  <>
                    <div className="bg-light rounded p-2 mb-3 small">
                      <div className="d-flex justify-content-between">
                        <span>Principal:</span>
                        <strong>{formatAmount(selectedLoanDetail.loan.principalAmount)}</strong>
                      </div>
                      <div className="d-flex justify-content-between">
                        <span>Remaining Balance:</span>
                        <strong className="text-primary">
                          {formatAmount(selectedLoanDetail.loan.remainingBalance)}
                        </strong>
                      </div>
                      <div className="d-flex justify-content-between align-items-center">
                        <span>Status:</span>
                        <span>
                          <span
                            className={`badge ${statusBadgeClass(selectedLoanDetail.loan.status)}`}
                          >
                            {selectedLoanDetail.loan.status}
                          </span>
                          {selectedLoanDetail.loan.isOverdue && (
                            <span className="badge text-bg-danger ms-1">OVERDUE</span>
                          )}
                        </span>
                      </div>
                    </div>

                    {repaymentError && (
                      <div className="alert alert-danger py-2 small">{repaymentError}</div>
                    )}

                    {selectedLoanDetail.loan.status !== 'SETTLED' ? (
                      <form onSubmit={handleAddRepayment} className="mb-3">
                        <div className="row g-2 mb-2">
                          <div className="col-6">
                            <label htmlFor="repayAmount" className="form-label small mb-1">
                              {selectedLoanDetail.loan.type === 'LENT'
                                ? 'Amount Received *'
                                : 'Amount Paid *'}
                            </label>
                            <input
                              id="repayAmount"
                              type="number"
                              step="0.01"
                              min="0.01"
                              max={selectedLoanDetail.loan.remainingBalance}
                              className="form-control form-control-sm"
                              value={repaymentForm.amount}
                              onChange={(e) =>
                                setRepaymentForm((p) => ({ ...p, amount: e.target.value }))
                              }
                              required
                            />
                          </div>
                          <div className="col-6">
                            <label htmlFor="repayDate" className="form-label small mb-1">
                              Payment Date *
                            </label>
                            <input
                              id="repayDate"
                              type="date"
                              className="form-control form-control-sm"
                              value={repaymentForm.paymentDate}
                              onChange={(e) =>
                                setRepaymentForm((p) => ({ ...p, paymentDate: e.target.value }))
                              }
                              required
                            />
                          </div>
                        </div>
                        <div className="mb-2">
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="Optional repayment note"
                            value={repaymentForm.notes}
                            onChange={(e) =>
                              setRepaymentForm((p) => ({ ...p, notes: e.target.value }))
                            }
                          />
                        </div>
                        <button
                          type="submit"
                          className="btn btn-success btn-sm w-100"
                          disabled={savingRepayment}
                        >
                          {savingRepayment ? 'Recording...' : 'Record Repayment'}
                        </button>
                      </form>
                    ) : (
                      <div className="alert alert-success py-2 small mb-3">
                        This loan is fully settled.
                      </div>
                    )}

                    <h3 className="h6 fw-semibold">Payment History</h3>
                    {selectedLoanDetail.repayments.length === 0 ? (
                      <div className="text-muted small">No repayments recorded yet.</div>
                    ) : (
                      <ul className="list-group list-group-flush">
                        {selectedLoanDetail.repayments.map((r) => (
                          <li
                            key={r.id}
                            className="list-group-item px-0 d-flex justify-content-between align-items-center"
                          >
                            <div>
                              <div className="fw-semibold small">{formatAmount(r.amount)}</div>
                              <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                                {r.paymentDate} {r.notes ? `— ${r.notes}` : ''}
                              </div>
                            </div>
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm"
                              onClick={() => handleDeleteRepayment(r.id)}
                            >
                              Undo
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Filters + Loans Table */}
        <div className="col-12 col-xl-8">
          <div className="card shadow-sm lt-stat-card">
            <div className="card-header bg-white">
              <div className="row g-2 align-items-center">
                <div className="col-12 col-md-4">
                  <input
                    type="search"
                    className="form-control form-control-sm"
                    placeholder="Search contact or notes..."
                    value={filters.search}
                    onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
                  />
                </div>
                <div className="col-6 col-md-2">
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
                  <select
                    className="form-select form-select-sm"
                    value={filters.status}
                    onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
                  >
                    <option value="">All Status</option>
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="PARTIAL">PARTIAL</option>
                    <option value="SETTLED">SETTLED</option>
                    <option value="OVERDUE">OVERDUE</option>
                  </select>
                </div>
                <div className="col-6 col-md-2">
                  <input
                    type="date"
                    className="form-control form-control-sm"
                    title="From date"
                    value={filters.from}
                    onChange={(e) => setFilters((p) => ({ ...p, from: e.target.value }))}
                  />
                </div>
                <div className="col-6 col-md-2">
                  <input
                    type="date"
                    className="form-control form-control-sm"
                    title="To date"
                    value={filters.to}
                    onChange={(e) => setFilters((p) => ({ ...p, to: e.target.value }))}
                  />
                </div>
              </div>
            </div>

            <div className="card-body p-0">
              {loading ? (
                <div className="p-3 text-muted small">Loading loans...</div>
              ) : loans.length === 0 ? (
                <div className="p-3 text-muted small">No loans match the selected filters.</div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover mb-0 align-middle">
                    <thead className="table-light">
                      <tr>
                        <th>Contact</th>
                        <th>Type</th>
                        <th className="text-end">Principal</th>
                        <th className="text-end">Remaining</th>
                        <th>Due Date</th>
                        <th>Status</th>
                        <th className="text-end">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loans.map((loan) => (
                        <tr key={loan.id}>
                          <td>
                            <div className="fw-semibold">{loan.contactName}</div>
                            <small className="text-muted">{loan.loanDate}</small>
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                loan.type === 'LENT' ? 'text-bg-success' : 'text-bg-secondary'
                              }`}
                            >
                              {loan.type}
                            </span>
                          </td>
                          <td className="text-end">{formatAmount(loan.principalAmount)}</td>
                          <td className="text-end fw-semibold">
                            {formatAmount(loan.remainingBalance)}
                          </td>
                          <td>
                            <div>{loan.dueDate || '—'}</div>
                            {loan.isOverdue && (
                              <span className="badge text-bg-danger">OVERDUE</span>
                            )}
                          </td>
                          <td>
                            <span className={`badge ${statusBadgeClass(loan.status)}`}>
                              {loan.status}
                            </span>
                          </td>
                          <td className="text-end">
                            <div className="btn-group btn-group-sm">
                              <Link
                                to={`/loans/${loan.id}`}
                                className="btn btn-outline-secondary"
                              >
                                Details
                              </Link>
                              <button
                                type="button"
                                className="btn btn-outline-success"
                                onClick={() => openLoanDetail(loan.id)}
                              >
                                Repay
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline-primary"
                                onClick={() => startEditLoan(loan)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline-danger"
                                onClick={() => handleDeleteLoan(loan)}
                              >
                                Delete
                              </button>
                            </div>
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


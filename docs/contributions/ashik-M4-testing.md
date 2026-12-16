# Retrospective Contribution Record — Ashik Rahman Shoikot

- **Team Member:** Ashik Rahman Shoikot (`2231081078`)
- **GitHub Account:** `@AshikOTF`
- **Assigned Scope:** **M4** Repayment Management & Repayment Verification

> **Authorship Notice:** This is a retrospective contribution record prepared after project completion on `main` (`7aebf0f`), not an original implementation commit. All implementation commits listed below (`f7c3693`, `bb0ffe0`) were recorded in Git under Team Leader **Md. Ismail Khunddkar**'s Git identity during integrated repository commits.

---

## 1. Assigned Scope Summary (M4: Repayment Management)

- Listing repayment history for an owned loan (`listRepayments`).
- Recording partial and full repayments (`createRepayment`) for both `LENT` (repayments received) and `BORROWED` (repayments made).
- Automatic calculation of `remaining_balance` and loan `status` (`ACTIVE` -> `PARTIAL` -> `SETTLED`).
- Strict overpayment rejection (`amount > remaining_balance` or `status === 'SETTLED'` returns HTTP `400`).
- Concurrency protection via MySQL transactions (`BEGIN TRANSACTION`) and row-level pessimistic locking (`SELECT ... FOR UPDATE`).
- Repayment undo (`deleteRepayment`) inside a database transaction that deletes the repayment and restores `remaining_balance` and `status` (`ACTIVE` if restored to `principal_amount`, otherwise `PARTIAL`).

---

## 2. Actual Source Files & Relevant Commits

| File | Module / Role | Ownership Context | Relevant Commits (on `main`) |
| :--- | :--- | :--- | :--- |
| `server/src/controllers/repaymentController.js` | `serializeRepayment`, `listRepayments`, `createRepayment`, `deleteRepayment` | Primary M4 backend | `f7c3693` |
| `server/src/routes/repaymentRoutes.js` | `DELETE /api/repayments/:id` | Primary M4 route | `f7c3693` |
| `server/src/routes/loanRoutes.js` | `GET /api/loans/:id/repayments`, `POST /api/loans/:id/repayments` | Shared route file (with M3 & Reminders) | `f7c3693`, `731d3ec` |
| `server/src/utils/money.js` | `parsePositiveMoneyToCents`, `toCents`, `centsToDecimal` | Shared utility supporting M3–M7 & M4 exact math | `f7c3693` |
| `client/src/pages/LoansPage.jsx` | Inline M4 repayment panel & history list | Shared UI (with M3) | `f7c3693`, `bb0ffe0`, `dbb4730` |
| `client/src/pages/LoanDetailPage.jsx` | Repayment form, client overpayment check, history table & Undo button | Shared UI (with M3 & Reminders) | `dbb4730`, `731d3ec` |
| `server/tests/concurrency_and_security.test.js` | Parallel repayment race-condition & isolation tests | Shared test suite covering M4 concurrency & security | `bb0ffe0` |

*Shared M3/M4, test & documentation files not exclusively owned:* `loanRoutes.js` (also mounts M3 loan CRUD and Email Reminders), `LoansPage.jsx` / `LoanDetailPage.jsx` (M3 loan overview/edit UI belongs to Musficqus Salehin's M3 scope, while the repayment form, overpayment guard, payment history, and Undo UI belong to Ashik's M4 scope), `server/tests/api.integration.test.js` (M4 test block), `server/tests/utils.test.js` (`money.js` unit tests), `docs/FINAL_PROJECT_REPORT.md` (Sections 5, 8.3, 8.4, 11), `docs/screenshots/loan-detail.png`, and `postman/LoanTrack.postman_collection.json` (`M3 & M4 - Loans & Repayments`: `Record Repayment`).

---

## 3. Transactional & Data-Integrity Design (`repaymentController.js`)

1. **Input & Decimal Validation:**
   - `parsePositiveMoneyToCents` parses positive amounts with up to 2 decimal places into integer cents, preventing negative/zero amounts and JavaScript floating-point drift.
   - `isValidIsoDate` verifies `paymentDate` is a valid calendar date (`YYYY-MM-DD`).
2. **Row-Level Locking (`createRepayment`):**
   - Acquires a pooled MySQL connection (`pool.getConnection()`) and calls `conn.beginTransaction()`.
   - Locks the target loan row with `SELECT id, user_id, principal_amount, remaining_balance, status FROM loans WHERE id = ? AND user_id = ? FOR UPDATE`.
   - Returns `404` if not found or owned by another user.
3. **Overpayment & Settled Guards:**
   - Rejects already-settled loans (`status === 'SETTLED'` or `remainingCents <= 0`) with `400`.
   - Rejects `amountCents > remainingCents` with `400` (`Repayment amount (...) exceeds outstanding balance (...).`) and rolls back.
4. **Atomic Persistence & Status Transition:**
   - Inserts into `repayments (loan_id, user_id, amount, payment_date, notes)` (also protected by schema FK `(loan_id, user_id) -> loans(id, user_id)` and `CHECK (amount > 0)`).
   - Computes `newRemainingCents = remainingCents - amountCents` and `newStatus = newRemainingCents === 0 ? 'SETTLED' : 'PARTIAL'`.
   - Updates `loans` and commits; rolls back in `catch` and releases connection in `finally`.
5. **Repayment Undo (`deleteRepayment`):**
   - Locks both the repayment row and parent loan row (`FOR UPDATE`), deletes the repayment, restores `remaining_balance` capped at `principal_amount`, sets status to `ACTIVE` or `PARTIAL`, and commits.

---

## 4. Actual Jest Test Evidence (`npm --prefix server test`)

Verified on `main` (`5 / 5` suites passed, `25 / 25` tests passed, `0` failed):

- **`server/tests/utils.test.js`:**
  - Confirms `parsePositiveMoneyToCents` accepts `'100'`, `'250.5'`, `'0.01'`, `19.99` and rejects `'0'`, `'-10'`, `'12.345'`, `'abc'`, `null`.
  - Confirms `toCents('0.10') + toCents('0.20') === 30` (`'0.30'`).
- **`server/tests/api.integration.test.js` (`M4` test block):**
  - Rejects `1000.01` against `1000.00` principal (`400`).
  - Partial repayment `400.00` updates `remainingBalance` to `'600.00'` and `status` to `'PARTIAL'`.
  - Rejects `600.01` against `600.00` remaining (`400`).
  - Final repayment `600.00` settles loan (`remainingBalance: '0.00'`, `status: 'SETTLED'`).
  - Rejects subsequent `10.00` repayment on settled loan (`400`).
  - `DELETE /api/repayments/:id` restores `remainingBalance` to `'400.00'` and `status` to `'PARTIAL'`.
- **`server/tests/concurrency_and_security.test.js`:**
  - **5 parallel `200.00` repayments (`Promise.all`) against a `500.00` loan:** Exactly `2` succeed (`201`), `3` fail (`400`), leaving `remainingBalance: '100.00'`, `status: 'PARTIAL'`, and `2` repayment rows.
  - **2 parallel `100.00` settlements against the remaining `100.00`:** Exactly `1` succeeds (`201`) and `1` fails (`400`), leaving `remainingBalance: '0.00'` and `status: 'SETTLED'`.
  - **Cross-user isolation:** User B gets `404` on `GET`/`POST /api/loans/:id/repayments` and `DELETE /api/repayments/:id` for User A's loan/repayment.
- **UI, Screenshot & Postman Evidence:**
  - Verified end-to-end in headless Chromium (`docs/screenshots/loan-detail.png` shows repayment progress bar, recorded payment history, and `Undo` action on `/loans/:id`).
  - Documented in `postman/LoanTrack.postman_collection.json` (`Record Repayment` under `M3 & M4 - Loans & Repayments`).

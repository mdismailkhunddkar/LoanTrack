# Retrospective Contribution Record — Musficqus Salehin

- **Team Member:** Musficqus Salehin (`2241081179`)
- **GitHub Account:** `@musficqussalehin`
- **Assigned Scope:** **M3** Loan Management

> **Authorship Notice:** This is a retrospective contribution record prepared after project completion on `main` (`7aebf0f`), not an original implementation commit. All implementation commits listed below (`f7c3693`, `bb0ffe0`, `dbb4730`) were recorded in Git under Team Leader **Md. Ismail Khunddkar**'s Git identity during integrated repository commits.

---

## 1. Assigned Scope Summary (M3: Loan Management)

- Recording personal loans in both directions:
  - **`LENT`** (receivable money lent to a contact)
  - **`BORROWED`** (payable money borrowed from a contact)
  - Supports multiple independent loans involving the same contact.
- Full loan CRUD (`listLoans`, `getLoan`, `createLoan`, `updateLoan`, `deleteLoan`) strictly scoped to `user_id = req.user.id`.
- Multi-criteria loan filtering (`search`, `type`, `status` including `OVERDUE`, `contactId`, `from`, `to`) via shared `buildLoanQueryFilters` and `queryLoansForUser`.
- Individual Loan Details page (`/loans/:id`) displaying principal, paid amount, remaining balance, repayment progress bar (`0–100%`), loan/due dates, overdue status badge, contact link (`/contacts/:contactId`), inline edit form, delete action, and embedded repayment management.

---

## 2. Actual Source Files & Relevant Commits

| File | Module / Role | Ownership Context | Relevant Commits (on `main`) |
| :--- | :--- | :--- | :--- |
| `server/src/controllers/loanController.js` | `serializeLoan`, `buildLoanQueryFilters`, `queryLoansForUser`, `listLoans`, `getLoan`, `createLoan`, `updateLoan`, `deleteLoan` | Primary M3 backend | `f7c3693` |
| `server/src/routes/loanRoutes.js` | `/api/loans` routes (`GET/POST /`, `GET/PUT/DELETE /:id`) | Shared route file (also mounts M4 `/:id/repayments` and `/:id/reminder`) | `f7c3693`, `dbb4730`, `731d3ec` |
| `client/src/pages/LoansPage.jsx` | Record/Edit Loan form, filter bar & loans table (`/loans`) | Primary M3 UI (shared with M4 inline repayment drawer) | `f7c3693`, `bb0ffe0`, `dbb4730` |
| `client/src/pages/LoanDetailPage.jsx` | Individual `/loans/:id` loan details, progress bar & edit/delete controls | Shared UI (M3 loan overview/edit + M4 repayments + Email Reminders) | `dbb4730`, `731d3ec` |

*Shared M3/M4 & infrastructure files not exclusively owned:* `server/src/routes/loanRoutes.js` (also mounts M4 repayments and Email Reminders), `client/src/pages/LoansPage.jsx` (M3 loan table/form + M4 inline repayment drawer), `client/src/pages/LoanDetailPage.jsx` (M3 loan overview/edit + M4 repayments + Email Reminders), `server/db/schema.sql`, `server/src/utils/money.js`, `server/src/utils/date.js`, `server/src/middleware/validateRequest.js`, `client/src/services/api.js`, `client/src/App.jsx`. M4 repayment logic (`repaymentController.js`, `repaymentRoutes.js`, and repayment actions inside `LoansPage.jsx` / `LoanDetailPage.jsx`) belongs to M4 rather than Musficqus's M3 scope.

---

## 3. Validation Rules & Repayment-Progress Integration

- **Creation Validation (`createLoan`):**
  - Verifies `contactId` is a positive integer and exists for `req.user.id` (`404` otherwise, preventing cross-user contact linking).
  - Enforces `type` in `['LENT', 'BORROWED']`.
  - Validates `principalAmount` via `parsePositiveMoneyToCents` (strictly `> 0`, at most 2 decimal places).
  - Validates `loanDate` and optional `dueDate` via `isValidIsoDate` (`YYYY-MM-DD`) and rejects `dueDate < loanDate` (`400`).
  - Initializes `remaining_balance = principal_amount` and `status = 'ACTIVE'`.
- **Transactional Edit Guard (`updateLoan`):**
  - Executes inside a MySQL transaction with `SELECT ... FOR UPDATE` on the loan row.
  - Queries `SUM(amount)` from `repayments` for the loan and rejects reducing `principalAmount` below already repaid total (`400`).
  - Automatically recalculates `remaining_balance = principalAmount - totalPaid` and updates `status` (`SETTLED` if `0`, `PARTIAL` if `totalPaid > 0`, otherwise `ACTIVE`).
- **Repayment-Progress Integration:**
  - `serializeLoan` computes `paidAmount = principalAmount - remainingBalance` and `isOverdue = (due_date < CURDATE() && status !== 'SETTLED')`.
  - `LoanDetailPage.jsx` renders Principal, Paid, Remaining, and a Bootstrap progress bar (`Math.round((paid / principal) * 100)%`), keeping M3 loan state synchronized with M4 repayments and undo operations.

---

## 4. Test & Verification Evidence

- **Jest + Supertest Suites (`npm --prefix server test` — `5/5` suites, `25/25` tests passing on `main`):**
  - `server/tests/api.integration.test.js`:
    - Verifies cross-user `POST /api/loans` using another user's `contactId` returns `404`.
    - Verifies `LENT` and `BORROWED` creation, `isOverdue` detection, and blocking `PUT /api/loans/:id` when `principalAmount < totalPaid` (`400`).
  - `server/tests/concurrency_and_security.test.js`:
    - Verifies invalid inputs return `400` (bad type `'GIFT'`, negative amount `'-50.00'`, 3 decimals `'10.123'`, invalid calendar date `'2025-02-29'`, `dueDate < loanDate`) and cross-user `GET`/`PUT`/`DELETE /api/loans/:id` return `404`.
- **Frontend Build, Browser E2E & Postman:**
  - `npm --prefix client run build` succeeded (`116` modules).
  - Verified `/loans` and `/loans/:id` end-to-end in headless Chromium (`docs/screenshots/loan-detail.png`), including `LoansPage.jsx` UI polish in `bb0ffe0`.
  - API collection requests documented in `postman/LoanTrack.postman_collection.json` (`M3 & M4 - Loans & Repayments`: `List Loans`, `Create Loan`, `Get Loan Details`).

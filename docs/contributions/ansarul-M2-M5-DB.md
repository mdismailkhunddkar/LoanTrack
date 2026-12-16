# Retrospective Contribution Record — Md. Ansarul Hoque Khan

- **Team Member:** Md. Ansarul Hoque Khan (`2241081188`)
- **GitHub Account:** `@ansarul-uu`
- **Assigned Scope:** **M2** Contacts Management, **M5** Transaction History, **4-Table MySQL Schema** & Demo Data

> **Authorship Notice:** This is a retrospective contribution record prepared after project completion on `main` (`7aebf0f`), not an original implementation commit. All implementation commits listed below (`4770be2`, `f7c3693`, `dbb4730`) were recorded in Git under Team Leader **Md. Ismail Khunddkar**'s Git identity during integrated repository commits.

---

## 1. Assigned Scope Summary

### MySQL Relational Schema (`server/db/schema.sql`)
- Four normalized `InnoDB` (`utf8mb4_unicode_ci`) tables in database `loantrack`:
  1. **`users`** — Registered accounts (`id`, `full_name`, `email` unique `uq_users_email`, `password_hash`, `phone`, timestamps).
  2. **`contacts`** — User-owned contacts (`user_id` FK `ON DELETE CASCADE`, `uq_contacts_id_user` unique composite key `(id, user_id)`, name search index `idx_contacts_user_name`).
  3. **`loans`** — Lending/borrowing records (`type` `ENUM('LENT','BORROWED')`, `principal_amount` and `remaining_balance` as `DECIMAL(12,2)`, `status` `ENUM('ACTIVE','PARTIAL','SETTLED')`, `loan_date`, `due_date`, `notes`, `uq_loans_id_user` `(id, user_id)`).
  4. **`repayments`** — Installment records (`amount` `DECIMAL(12,2)`, `payment_date`, `notes`, `idx_repayments_user_date`, `idx_repayments_loan_id`).
- **Composite Ownership Foreign Keys & Constraints:**
  - `fk_loans_contact_user`: `FOREIGN KEY (contact_id, user_id) REFERENCES contacts (id, user_id) ON DELETE RESTRICT ON UPDATE CASCADE` — enforces at the database level that a loan's contact belongs to the same user and prevents deleting contacts with existing loans.
  - `fk_repayments_loan_user`: `FOREIGN KEY (loan_id, user_id) REFERENCES loans (id, user_id) ON DELETE CASCADE ON UPDATE CASCADE` — enforces that every repayment belongs to the same user as its parent loan.
  - `CHECK` constraints: `principal_amount > 0`, `remaining_balance >= 0 AND remaining_balance <= principal_amount`, `due_date IS NULL OR due_date >= loan_date`, and `repayments.amount > 0`.

### M2: Contact Management
- Create, list, view, edit, and delete contacts strictly scoped by `user_id = req.user.id`.
- Live search by `full_name`, `phone`, or `email` (`?search=`).
- Per-contact financial summary (`loanCount`, `receivableBalance`, `payableBalance`, `netBalance`) computed via SQL `LEFT JOIN loans` aggregation.
- `409 Conflict` guard in `deleteContact` when MySQL raises `ER_ROW_IS_REFERENCED_2` / `errno 1451` for contacts referenced by existing loans.
- Individual Contact Statement & Activity page (`/contacts/:id`) showing per-contact balances, associated loans, and all associated transactions.

### M5: History & Search (Transaction History)
- Unified chronological ledger combining `LOAN` originations (`loans`) and `REPAYMENT` records (`repayments`) via parameterized SQL `UNION ALL` in `queryTransactionsForUser`.
- Multi-criteria filtering: `search` (contact name or notes), `eventType` (`ALL`, `LOAN`, `REPAYMENT`), `type` (`LENT`, `BORROWED`), `status` (`ACTIVE`, `PARTIAL`, `SETTLED`, `OVERDUE`), `contactId`, and date range (`from`, `to`).

---

## 2. Actual Source Files & Relevant Commits

| File | Module / Role | Ownership Context | Relevant Commits (on `main`) |
| :--- | :--- | :--- | :--- |
| `server/db/schema.sql` | 4-table MySQL schema, composite FKs, indexes & checks | Primary DB design | `4770be2` |
| `server/src/controllers/contactController.js` | `listContacts`, `getContact`, `createContact`, `updateContact`, `deleteContact` | Primary M2 backend (reuses `queryLoansForUser` & `queryTransactionsForUser`) | `f7c3693`, `dbb4730` |
| `server/src/routes/contactRoutes.js` | Authenticated `/api/contacts` router | Primary M2 routes | `f7c3693` |
| `server/src/controllers/transactionController.js` | `buildTransactionFilters`, `queryTransactionsForUser`, `listTransactions` | Primary M5 backend | `f7c3693`, `dbb4730` |
| `server/src/routes/transactionRoutes.js` | Authenticated `/api/transactions` router | Primary M5 route | `f7c3693` |
| `client/src/pages/ContactsPage.jsx` | Contacts create/edit/delete/search UI & net balance column | Primary M2 UI | `f7c3693`, `dbb4730` |
| `client/src/pages/ContactDetailPage.jsx` | Per-contact balance cards, loans table & transactions table (`/contacts/:id`) | Primary M2 UI (shares M7 CSV/PDF export buttons) | `dbb4730` |
| `client/src/pages/TransactionsPage.jsx` | Transaction ledger & filter controls (`/transactions`) | Primary M5 UI | `f7c3693` |

*Shared files not exclusively owned:* `server/src/app.js`, `server/src/config/db.js`, `server/src/middleware/*`, `client/src/App.jsx`, `client/src/services/api.js`, `client/src/utils/formatters.js`.

---

## 3. API Endpoints & UI Functionality

- **M2 Endpoints:**
  - `GET /api/contacts?search=` — Lists user's contacts with `loanCount`, `receivableBalance`, `payableBalance`, `netBalance`.
  - `POST /api/contacts` — Creates a contact (`fullName` required, optional `phone`, `email`, `notes`).
  - `GET /api/contacts/:id` — Returns contact balances along with `loans` and `transactions` for that contact (`404` if not owned).
  - `PUT /api/contacts/:id` — Updates owned contact (`404` if not owned).
  - `DELETE /api/contacts/:id` — Deletes unreferenced contact; returns `409 Conflict` if referenced by loans.
- **M5 Endpoint:**
  - `GET /api/transactions` — Returns unified `LOAN` + `REPAYMENT` entries with `directionLabel` (`Money Lent`, `Money Borrowed`, `Repayment Received`, `Repayment Made`) and query filters.

---

## 4. Test & Verification Evidence

- **Schema Verification:** `server/db/schema.sql` applied and verified against local MySQL `26.10.0` (`users`, `contacts`, `loans`, `repayments` tables created).
- **Jest + Supertest Integration Suite (`npm --prefix server test` — `5/5` suites, `25/25` tests passing on `main`):**
  - `server/tests/api.integration.test.js`:
    - `M2` test: Contact creation, `?search=Charlie` filtering, update, cross-user `404` isolation, and `GET /api/contacts/:id` returning per-contact balances (`receivableBalance: 400.00`, `payableBalance: 300.00`, `netBalance: 100.00`), `loans`, and `transactions`.
    - `M3`/`M2` FK test: Confirms deleting a contact referenced by a loan returns `409`.
    - `M5` test: Verifies `GET /api/transactions?search=Charlie` and `?eventType=REPAYMENT&type=LENT` filtering.
  - `server/tests/concurrency_and_security.test.js`: Verifies cross-user `404` isolation on contacts & empty transaction history for a second user, plus simulated DB error `500` handling.
- **Browser E2E & Screenshots:** Verified in headless Chromium (`docs/screenshots/contact-detail.png`, `docs/screenshots/transactions.png`) and documented in `postman/LoanTrack.postman_collection.json` (`M2 - Contacts` and `Transaction History`).
- **Demo Data Note:** Demo records were seeded directly into MySQL during local evaluation for account verification; no standalone `seed.sql` file was committed to `main`.

# LoanTrack: A Web-Based Personal Loan Management System
## Final Project Report

---

## 1. Cover Page & Team Details

| Field | Details |
| :--- | :--- |
| **Project Title** | LoanTrack: A Web-Based Personal Loan Management System |
| **Course Name** | Software Engineering Lab |
| **Batch / Section** | Batch 61 / Section E |
| **Submitted To** | Abu Omayer |
| **Proposal Date** | 15 October 2026 |
| **Report Date** | 10 December 2026 |
| **Repository** | https://github.com/mdismailkhunddkar/LoanTrack |
| **Branch** | `feature/mvp-m1-m7` |

### Team Members

| No. | Name | Student ID | Role & Module Ownership (Proposal Plan) |
| :--- | :--- | :--- | :--- |
| 1 | **Md Ismail Khunddkar** | `2241081178` | Team Leader; M1 (Authentication & Profile), M7 (Reports), repository setup & security checks |
| 2 | **Md. Ansarul Hoque Khan** | `2241081188` | M2 (Contact Management), M5 (History & Search), database schema & sample data |
| 3 | **Musficqus Salehin** | `2241081179` | M3 (Loan Management), M6 (Dashboard & Due Dates), UML diagrams & design docs |
| 4 | **Ashik Rahman Shoikot** | `2231081078` | M4 (Repayment Management), test plan, test cases & verification docs |

---

## 2. Introduction & Problem Statement

### Introduction
LoanTrack is a three-tier web application designed to help individuals record, monitor, and settle personal loans in one private workspace. People frequently lend money to or borrow money from friends, classmates, colleagues, and family members, often settling those amounts across multiple partial installments. LoanTrack replaces scattered phone notes, diaries, and chat messages with a structured, searchable, and database-backed personal ledger.

### Problem Statement
Informal personal lending and borrowing create recurring financial and interpersonal problems:
1. **Forgotten or disputed amounts:** Without an authoritative log, lenders and borrowers lose track of principal amounts and transaction dates.
2. **Poor handling of partial repayments:** Multi-installment repayments make manual balance tracking error-prone.
3. **Lack of overall financial visibility:** Users managing multiple loans in both directions cannot quickly determine their total receivable, total payable, or net balance.
4. **Missed due dates:** Without due-date tracking and overdue indicators, upcoming or late repayments are easily overlooked.
5. **Unsearchable scattered records:** Informal notes cannot be filtered by contact, date range, direction, or status.

---

## 3. Proposed Solution & Objectives

### Proposed Solution
LoanTrack provides each registered user with an isolated private account backed by MySQL, an Express REST API, and a responsive React + Bootstrap 5 interface:
- Users register and authenticate securely with `bcrypt` password hashing and JWT Bearer tokens.
- Users manage personal contacts and view per-contact balance summaries and transaction statements.
- Users record loans as `LENT` (receivable) or `BORROWED` (payable) with principal amount, loan date, optional due date, and notes.
- Users record partial or full repayments inside MySQL row-locked transactions (`SELECT ... FOR UPDATE`) that prevent overpayments and update `remaining_balance` and `status` (`ACTIVE`, `PARTIAL`, `SETTLED`) automatically.
- Users inspect dashboard totals, overdue and upcoming due dates, searchable transaction history, and export CSV reports or printable PDF statements.

### Project Objectives
- Build a working three-tier personal loan management system using React, Express.js, and MySQL.
- Support lending, borrowing, partial/full repayments, and automatic remaining-balance calculation using exact decimal arithmetic.
- Guarantee strict per-user data isolation at both the API layer (`user_id` filtering) and database layer (composite foreign keys).
- Verify all modules through unit tests, API integration/concurrency tests, Postman collection, and interactive browser testing.

---

## 4. Target Users & Project Scope

### Target Users
- **Registered User** (sole system role): Students, salaried workers, small shopkeepers, and household earners who manage informal personal loans privately.

### In-Scope Features (Completed)
- User registration, login, logout, profile editing, and password change (`M1`).
- Contact CRUD, contact search, loan-reference delete protection, per-contact balances, and per-contact transaction history (`M2`).
- Loan CRUD (`LENT` and `BORROWED`), due-date tracking, and dedicated individual Loan Details view (`M3`).
- Partial and full repayments, overpayment rejection, automatic remaining balance and status updates, and repayment undo (`M4`).
- Unified chronological transaction history with contact search and type, status, entry-type, and date-range filters (`M5`).
- Dashboard totals (`totalReceivable`, `totalPayable`, `netBalance`), overdue alerts, and upcoming due dates (`M6`).
- CSV export for loans, transactions, and individual contact statements, plus print-to-PDF support (`M7`).

### Out-of-Scope Items (Preserved as Excluded)
- Bank, mobile-wallet, or payment gateway integrations (no real money transfer).
- Shared multi-user ledgers.
- Multi-currency conversion.
- Native Android/iOS apps (web responsive UI used instead).
- Interest calculations and automated SMS/email reminders.

---

## 5. Functional Requirements & Modules (`M1–M7`)

| Module | Implemented Functionality | Backend Endpoints | Frontend Routes |
| :--- | :--- | :--- | :--- |
| **M1: Authentication & Profile** | Registration (`409` duplicate email guard), login (`bcrypt`), stateless logout, JWT Bearer auth middleware, view/edit profile, password update | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/profile`, `PUT /api/profile` | `/login`, `/register`, `/profile` |
| **M2: Contact Management** | Create, view, edit, delete contacts (`409` delete guard when referenced by loans), live search, per-contact receivable/payable/net balance, full contact transaction history | `GET /api/contacts`, `POST /api/contacts`, `GET /api/contacts/:id`, `PUT /api/contacts/:id`, `DELETE /api/contacts/:id` | `/contacts`, `/contacts/:id` |
| **M3: Loan Management** | Record `LENT` / `BORROWED` loans, edit (rejects principal below already paid amount), delete, filter, individual loan details page with repayment progress bar | `GET /api/loans`, `POST /api/loans`, `GET /api/loans/:id`, `PUT /api/loans/:id`, `DELETE /api/loans/:id` | `/loans`, `/loans/:id` |
| **M4: Repayment Management** | Transactional (`FOR UPDATE`) partial/full repayments, integer-cents arithmetic (`money.js`), reject `amount > remainingBalance`, auto-update `remaining_balance` & `status` (`ACTIVE`/`PARTIAL`/`SETTLED`), undo repayment | `GET /api/loans/:id/repayments`, `POST /api/loans/:id/repayments`, `DELETE /api/repayments/:id` | `/loans`, `/loans/:id` |
| **M5: History & Search** | Unified `LOAN` + `REPAYMENT` chronological feed (`UNION ALL`), search by contact/notes, filter by `eventType`, `type`, `status`, `contactId`, `from`, `to` | `GET /api/transactions` | `/transactions` |
| **M6: Dashboard & Due Dates** | Total receivable, total payable, net balance, active/settled/overdue counts, overdue list (`daysOverdue`), upcoming due list (`daysUntilDue`) | `GET /api/dashboard/summary` | `/` |
| **M7: Reports** | Formula-safe CSV export for loans, transactions, and contact statements; `@media print` printable statement PDF | `GET /api/reports/loans.csv`, `GET /api/reports/transactions.csv`, `GET /api/reports/contacts/:id.csv` | `/reports`, `/contacts/:id` |
| **Email Reminders** | On-demand SMTP email reminder from individual loan details sent to the authenticated user's registered email (`503` if SMTP unconfigured) | `POST /api/loans/:id/reminder` | `/loans/:id` |

---

## 6. Selected Agile SDLC & Development Stages

LoanTrack followed an **Agile (Scrum-style) incremental delivery** workflow using feature branches and GitHub Pull Requests:

| Increment | Branch | Delivered Scope |
| :--- | :--- | :--- |
| **P0 (Foundation)** | `feature/project-foundation` (`4770be2`) | Monorepo (`client/` + `server/`), normalized MySQL `schema.sql`, `mysql2/promise` pool, CORS/validation/error middleware, `GET /api/health`, Bootstrap 5 shell, initial Jest/Supertest health tests |
| **MVP (M1–M7)** | `feature/mvp-m1-m7` (`f7c3693`) | Complete M1–M7 backend controllers/routes, React pages, JWT auth context, Postman collection, unit & integration tests |
| **E2E & Proposal Alignment** | `feature/mvp-m1-m7` | Favicon `404` fix, loan status badge UI fix, Contact Details (`/contacts/:id`), Loan Details (`/loans/:id`), Contact Statement CSV & PDF print styles, concurrency & security regression suite, Playwright desktop/mobile E2E verification |

---

## 7. System Architecture & Technology Stack

### Three-Tier Architecture

```mermaid
flowchart LR
  User["Registered User (Browser - Desktop / Mobile)"]
  Frontend["Presentation Tier: React 18 + Vite + Bootstrap 5 + Axios"]
  Backend["Application Tier: Node.js + Express.js REST API (JWT + bcrypt + Transactions)"]
  Database["Data Tier: MySQL 8+ (InnoDB, DECIMAL(12,2), Composite FKs)"]

  User -->|HTTP/UI| Frontend
  Frontend -->|JSON / CSV over REST + Bearer JWT| Backend
  Backend -->|Parameterized SQL via mysql2/promise Pool| Database
```

### Approved Technology Stack
- **Frontend:** React 18, Vite 6, JavaScript, React Router 7, Bootstrap 5, Axios
- **Backend:** Node.js (`v24.14.0`), Express.js (`^4.21.2`), Nodemailer (`^10.6.6` / SMTP)
- **Database:** MySQL (`26.10.0` verified locally) via `mysql2/promise`
- **Security:** `bcrypt` (cost 10), `jsonwebtoken` (JWT Bearer authentication), restricted `cors`
- **Testing & API Docs:** Jest (`^29.7.0`), Supertest (`^7.0.0`), Postman (`postman/LoanTrack.postman_collection.json`), Playwright (`playwright-core` standalone E2E runner)

---

## 8. UML Diagrams (Derived from Actual Codebase)

### 8.1 Use Case Diagram

```mermaid
flowchart LR
  Actor["Registered User"]
  subgraph LoanTrack System
    UC1["Register / Log In / Log Out (M1)"]
    UC2["View & Edit Profile / Change Password (M1)"]
    UC3["Manage Contacts & View Contact Activity (M2)"]
    UC4["Record & Manage Loans: LENT / BORROWED (M3)"]
    UC5["Record / Undo Repayments & Auto-Update Balance (M4)"]
    UC6["Search & Filter Transaction History (M5)"]
    UC7["View Dashboard Totals & Due/Overdue Alerts (M6)"]
    UC8["Export CSV Reports & Printable PDF Statements (M7)"]
  end

  Actor --> UC1
  Actor --> UC2
  Actor --> UC3
  Actor --> UC4
  Actor --> UC5
  Actor --> UC6
  Actor --> UC7
  Actor --> UC8
```

### 8.2 Class Diagram (Backend Controllers, Models & Utilities)

```mermaid
classDiagram
  class User {
    +BigInt id
    +String full_name
    +String email
    +String password_hash
    +String phone
    +register()
    +login()
    +logout()
    +getProfile()
    +updateProfile()
  }

  class Contact {
    +BigInt id
    +BigInt user_id
    +String full_name
    +String phone
    +String email
    +String notes
    +listContacts()
    +getContact()
    +createContact()
    +updateContact()
    +deleteContact()
  }

  class Loan {
    +BigInt id
    +BigInt user_id
    +BigInt contact_id
    +Enum type [LENT|BORROWED]
    +Decimal principal_amount
    +Decimal remaining_balance
    +Enum status [ACTIVE|PARTIAL|SETTLED]
    +Date loan_date
    +Date due_date
    +listLoans()
    +getLoan()
    +createLoan()
    +updateLoan()
    +deleteLoan()
  }

  class Repayment {
    +BigInt id
    +BigInt loan_id
    +BigInt user_id
    +Decimal amount
    +Date payment_date
    +String notes
    +listRepayments()
    +createRepayment()
    +deleteRepayment()
  }

  User "1" --> "0..*" Contact : owns
  User "1" --> "0..*" Loan : owns
  Contact "1" --> "0..*" Loan : referenced_by
  Loan "1" --> "0..*" Repayment : settled_by
```

### 8.3 Activity Diagram (Transactional Repayment Flow — `repaymentController.js`)

```mermaid
flowchart TD
  Start([User submits repayment amount & date]) --> ValidateInput{Valid amount > 0 & YYYY-MM-DD?}
  ValidateInput -- No --> Err400[Return 400 Bad Request]
  ValidateInput -- Yes --> BeginTx[BEGIN TRANSACTION + SELECT ... FOR UPDATE on loans]
  BeginTx --> Found{Loan exists & belongs to req.user.id?}
  Found -- No --> Rollback404[ROLLBACK + Return 404 Not Found]
  Found -- Yes --> Settled{status == SETTLED or remaining <= 0?}
  Settled -- Yes --> RollbackSettled[ROLLBACK + Return 400 Already Settled]
  Settled -- No --> Overpay{amountCents > remainingCents?}
  Overpay -- Yes --> RollbackOverpay[ROLLBACK + Return 400 Overpayment Rejected]
  Overpay -- No --> InsertRepay[INSERT INTO repayments]
  InsertRepay --> Calc[newRemaining = remainingCents - amountCents; status = SETTLED if 0 else PARTIAL]
  Calc --> UpdateLoan[UPDATE loans SET remaining_balance, status]
  UpdateLoan --> CommitTx[COMMIT + Return 201 Created]
```

### 8.4 Sequence Diagram (`POST /api/loans/:id/repayments`)

```mermaid
sequenceDiagram
  actor U as Registered User
  participant UI as React (LoanDetailPage / LoansPage)
  participant API as Express API (authMiddleware + repaymentController)
  participant DB as MySQL (InnoDB Pool)

  U->>UI: Submit repayment (amount, paymentDate, notes)
  UI->>UI: Client validation (0 < amount <= remainingBalance)
  UI->>API: POST /api/loans/:id/repayments (Authorization: Bearer JWT)
  API->>API: Verify JWT -> req.user.id
  API->>DB: BEGIN TRANSACTION
  API->>DB: SELECT ... FROM loans WHERE id=? AND user_id=? FOR UPDATE
  DB-->>API: Locked loan row (principal, remaining_balance, status)
  alt amountCents > remainingCents or status == SETTLED
    API->>DB: ROLLBACK
    API-->>UI: 400 Bad Request (Overpayment rejected)
    UI-->>U: Display error alert
  else valid repayment
    API->>DB: INSERT INTO repayments (...)
    API->>DB: UPDATE loans SET remaining_balance=?, status=?
    API->>DB: COMMIT
    API-->>UI: 201 Created { repayment, loanUpdate }
    UI-->>U: Show updated balance, progress bar & payment history
  end
```

---

## 9. Database ER Diagram & Table Descriptions

Defined in [`server/db/schema.sql`](file:///Users/theitsolution/LoanTrack/server/db/schema.sql) using `InnoDB` and `utf8mb4_unicode_ci`. All monetary columns use `DECIMAL(12,2)`. Composite foreign keys (`uq_contacts_id_user` and `uq_loans_id_user`) enforce at the database level that a loan's contact and a repayment's loan always belong to the exact same `user_id`.

```mermaid
erDiagram
  USERS ||--o{ CONTACTS : "owns (user_id)"
  USERS ||--o{ LOANS : "owns (user_id)"
  CONTACTS ||--o{ LOANS : "linked via (contact_id, user_id)"
  LOANS ||--o{ REPAYMENTS : "repaid via (loan_id, user_id)"

  USERS {
    BIGINT id PK
    VARCHAR full_name
    VARCHAR email UK
    VARCHAR password_hash
    VARCHAR phone
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }

  CONTACTS {
    BIGINT id PK
    BIGINT user_id FK
    VARCHAR full_name
    VARCHAR phone
    VARCHAR email
    VARCHAR notes
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }

  LOANS {
    BIGINT id PK
    BIGINT user_id FK
    BIGINT contact_id FK
    ENUM type
    DECIMAL principal_amount
    DECIMAL remaining_balance
    ENUM status
    DATE loan_date
    DATE due_date
    TEXT notes
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }

  REPAYMENTS {
    BIGINT id PK
    BIGINT loan_id FK
    BIGINT user_id FK
    DECIMAL amount
    DATE payment_date
    VARCHAR notes
    TIMESTAMP created_at
    TIMESTAMP updated_at
  }
```

### Table Summary
- **`users`**: Stores registered accounts (`email` unique, `password_hash` via `bcrypt`).
- **`contacts`**: User-scoped contacts (`fk_contacts_user`, `uq_contacts_id_user`, indexed on `(user_id, full_name)`).
- **`loans`**: Tracks `LENT` / `BORROWED` loans with `CHECK (principal_amount > 0)`, `CHECK (remaining_balance >= 0 AND remaining_balance <= principal_amount)`, `CHECK (due_date IS NULL OR due_date >= loan_date)`, and `ON DELETE RESTRICT` on `fk_loans_contact_user` so contacts with existing loans cannot be deleted silently.
- **`repayments`**: Stores individual repayments with `CHECK (amount > 0)` and `ON DELETE CASCADE` on `fk_repayments_loan_user`.

---

## 10. Implementation Details & Screenshots

### Key Implementation Highlights
- **Monetary Precision ([`server/src/utils/money.js`](file:///Users/theitsolution/LoanTrack/server/src/utils/money.js)):** All backend balance arithmetic converts `DECIMAL(12,2)` strings into integer cents (`Math.round(Number(val) * 100)`) before comparing or subtracting, avoiding floating-point rounding drift.
- **Row-Level Concurrency Safety ([`server/src/controllers/repaymentController.js`](file:///Users/theitsolution/LoanTrack/server/src/controllers/repaymentController.js)):** `createRepayment` and `deleteRepayment` execute inside MySQL transactions with `SELECT ... FOR UPDATE` locks, preventing parallel repayments from exceeding the remaining balance.
- **CSV Formula Injection Protection ([`server/src/controllers/reportController.js`](file:///Users/theitsolution/LoanTrack/server/src/controllers/reportController.js)):** Prefixes cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'` before quoting.
- **Frontend Auth & Responsive UI ([`client/src/context/AuthContext.jsx`](file:///Users/theitsolution/LoanTrack/client/src/context/AuthContext.jsx), [`client/src/components/Layout.jsx`](file:///Users/theitsolution/LoanTrack/client/src/components/Layout.jsx)):** Axios interceptors attach `Authorization: Bearer <token>`, handle `401` session expiry cleanly, and provide a responsive desktop sidebar + mobile offcanvas navigation drawer + print stylesheet.

### Verified Application Screenshots

1. **Dashboard Overview (Desktop `1440x900`)**  
   ![LoanTrack Dashboard](screenshots/dashboard.png)

2. **Contact Statement & Activity (`/contacts/:id`)**  
   ![Contact Statement and Activity](screenshots/contact-detail.png)

3. **Individual Loan Details & Repayments (`/loans/:id`)**  
   ![Loan Details and Repayments](screenshots/loan-detail.png)

4. **Transaction History & Filters (`/transactions`)**  
   ![Transaction History](screenshots/transactions.png)

5. **Responsive Mobile Dashboard (`390x844`)**  
   ![Mobile Responsive Dashboard](screenshots/mobile-dashboard.png)

---

## 11. Testing Strategy, Test Cases & Actual Results

### Testing Strategy
- **Unit Tests (`server/tests/utils.test.js`):** Monetary cent parsing/rounding and strict calendar date validation.
- **Middleware & Health Tests (`server/tests/health.test.js`):** `/api/health` connected/disconnected/missing-config responses, 404 handler, 400 malformed JSON, 403 CORS rejection.
- **End-to-End API Integration Tests (`server/tests/api.integration.test.js`):** Full M1–M7 lifecycle against live MySQL (`loantrack`).
- **Concurrency & Security Regression Tests (`server/tests/concurrency_and_security.test.js`):** Parallel repayment race conditions, cross-user IDOR isolation, invalid input validation, and DB failure handling.
- **Email Reminder Tests (`server/tests/reminder.test.js`):** Mocked Nodemailer transport verifying recipient (`req.user` registered email, never contact email), payload details, settled-loan/cross-user guards, `503` missing SMTP config, and `502` SMTP failure handling.
- **Interactive Browser E2E Verification (Playwright + headless Chromium):** Verified all 13 desktop and mobile user flows (`1440x900` and `390x844`) including live CSV downloads, plus live local SMTP handshake verification for configured, unconfigured, and failing SMTP states.

### Test Case Matrix (Executed & Verified)

| ID | Module | Scenario | Expected Result | Actual Result |
| :--- | :--- | :--- | :--- | :--- |
| **TC01** | M1 | Register new user with valid details | `201 Created`, JWT issued, password hashed, redirected to `/` | **PASS** |
| **TC02** | M1 | Login with wrong password | `401 Unauthorized`, error message displayed | **PASS** |
| **TC03** | M1 | Update profile name & phone and reload | `200 OK`, updated values persist from MySQL | **PASS** |
| **TC04** | M2 | Create, edit, search, delete unreferenced contact | All CRUD + search operations succeed; `409` if loans exist | **PASS** |
| **TC05** | M2 | View contact details (`/contacts/:id`) | Shows per-contact receivable, payable, net balance, loans & transactions | **PASS** |
| **TC06** | M3 | Record `LENT` & `BORROWED` loans on same contact + view `/loans/:id` | Both loans saved independently; detail page renders progress & history | **PASS** |
| **TC07** | M4 | Partial repayment (`400` on `1,000`), overpayment (`1,200`), and settlement (`600`) | Remaining updates `1000 -> 600 -> 0`; overpayment rejected (`400`); status `PARTIAL -> SETTLED` | **PASS** |
| **TC08** | M4 | 5 concurrent `200.00` repayments on `500.00` loan | Exactly 2 succeed (`201`), 3 rejected (`400`), remaining `100.00` | **PASS** |
| **TC09** | M5 | Filter transaction history by contact search and type | Returns matching `LOAN` and `REPAYMENT` entries only | **PASS** |
| **TC10** | M6 | Dashboard totals & overdue/upcoming due dates | Displays exact receivable, payable, net balance, overdue days & upcoming dates | **PASS** |
| **TC11** | M7 | Export Loans, Transactions & Contact Statement CSV | Downloads valid CSV files scoped strictly to authenticated user | **PASS** |
| **TC12** | Security | User B attempts to read/modify User A records | Returns `404` on ID routes and empty lists/CSVs on User B endpoints | **PASS** |
| **TC13** | Reminders | Send loan reminder with configured SMTP vs unconfigured SMTP | `200 OK` sent to user's email with overdue/balance details; `503` when unconfigured; `404` for other users | **PASS** |

### Actual Automated Suite Results (`npm --prefix server test`)
- **Suites Passed:** `5 / 5` (`api.integration.test.js`, `concurrency_and_security.test.js`, `health.test.js`, `reminder.test.js`, `utils.test.js`)
- **Tests Passed:** `25 / 25` (`0` failed, `0` skipped)
- **Frontend Build (`npm --prefix client run build`):** Passed (`116` modules transformed, built `client/dist/` in `727ms`).

---

## 12. Results, Limitations & Conclusion

### Results
All seven modules (`M1–M7`) defined in the original proposal are implemented and verified end to end across React, Express.js, and MySQL. Every in-scope requirement—including per-contact balances and transaction histories, individual loan detail pages, transactional partial/full repayments with overpayment rejection, dashboard due-date tracking, and CSV/printable PDF reports—works reliably on both desktop and mobile viewports.

### Known Limitations
1. **macOS Port 5000 Conflict:** macOS ControlCenter (AirPlay Receiver) binds port `5000` by default; on macOS, configure `PORT=5001` and `VITE_API_BASE_URL=http://localhost:5001/api`.
2. **Stateless JWT Logout:** `POST /api/auth/logout` clears the token client-side; an intercepted JWT remains valid until `JWT_EXPIRES_IN` expires unless a server-side token revocation store is added.
3. **PDF Export Mechanism:** PDF export uses browser print-to-PDF (`window.print()` with dedicated `@media print` CSS rules hiding navigation chrome) rather than a server-side binary PDF generator.
4. **SQL User Deletion Order:** Because `loans` references `contacts` with `ON DELETE RESTRICT` while both cascade from `users`, direct SQL deletion of a `users` row requires deleting the user's `loans` first.

### Conclusion
LoanTrack fulfills the Software Engineering Lab proposal as a secure, responsive, and well-tested personal loan management system ready for demonstration and final evaluation.

---

## 13. References

1. I. Sommerville, *Software Engineering*, 10th ed. Pearson, 2016.
2. R. S. Pressman and B. R. Maxim, *Software Engineering: A Practitioner's Approach*, 9th ed. McGraw-Hill, 2019.
3. K. Schwaber and J. Sutherland, *The Scrum Guide*, 2020. https://scrumguides.org
4. React Documentation. https://react.dev
5. Express.js Documentation. https://expressjs.com
6. MySQL 8.0 Reference Manual. https://dev.mysql.com/doc
7. Bootstrap 5 Documentation. https://getbootstrap.com/docs/5.3
8. Jest & Supertest Documentation. https://jestjs.io


# LoanTrack — Personal Loan Management System

Web-based personal loan management system built as a Software Engineering Lab project.

## Technology Stack

- **Frontend:** React, Vite, JavaScript, Bootstrap 5, Axios, React Router
- **Backend:** Node.js, Express.js, Nodemailer (SMTP email reminders)
- **Database:** MySQL (`mysql2/promise`)
- **Authentication:** `bcrypt`, `jsonwebtoken` (JWT)
- **Testing:** Jest, Supertest, Postman (`postman/LoanTrack.postman_collection.json`)

## Implemented Modules

- **M1 Authentication & Profile:** Registration, login, logout, profile view/edit, password updates, `bcrypt` hashing, and JWT Bearer middleware.
- **M2 Contact Management:** Create, list/search, edit, and delete private contacts per user (with foreign-key deletion protection if loans exist), per-contact balance summaries, and individual contact statement view (`/contacts/:id`).
- **M3 Loan Management:** Record `LENT` and `BORROWED` loans linked to owned contacts, view/edit/delete loans, due-date tracking, and individual loan details page (`/loans/:id`).
- **M4 Repayment Management:** Record full or partial repayments inside MySQL transactions (`FOR UPDATE`), automatically update remaining balance and loan status (`ACTIVE`, `PARTIAL`, `SETTLED`), reject overpayments, and undo repayments cleanly.
- **M5 History & Search:** Unified chronological transaction feed (`LOAN` and `REPAYMENT` entries) with contact/note search and date/type/status filters.
- **M6 Dashboard & Due Dates:** Total receivable, total payable, net balance, overdue alerts, and upcoming due-date schedule.
- **M7 Reports:** Formula-safe CSV export for loans (`/api/reports/loans.csv`), transactions (`/api/reports/transactions.csv`), and contact statements (`/api/reports/contacts/:id.csv`), plus printable PDF statements.
- **Email Reminders:** Manual on-demand loan reminder emails (`POST /api/loans/:id/reminder`) sent via Nodemailer SMTP to the authenticated user's registered email address (containing contact name, direction, outstanding balance, due date, and overdue status).

> **macOS Note:** On macOS where AirPlay Receiver uses port `5000`, set `PORT=5001` and `VITE_API_BASE_URL=http://localhost:5001/api`.
>
> **Final Project Report:** See [`docs/FINAL_PROJECT_REPORT.md`](docs/FINAL_PROJECT_REPORT.md).

## Prerequisites

- **Node.js** (v20+ recommended; tested with v24.14.0)
- **npm** (v10+ recommended)
- **MySQL Server** (8.0+ recommended)

## Setup Instructions

### 1. Configure Environment Variables

Copy `.env.example` to `.env` in the repository root (or `server/.env`) and set your local MySQL credentials and `JWT_SECRET`:

```bash
cp .env.example .env
```

Never commit `.env` or any real database credentials or secrets.

### 2. Initialize the MySQL Database

Ensure MySQL Server is running, then apply `server/db/schema.sql`:

```bash
mysql -u root -p < server/db/schema.sql
```

### 3. Install Dependencies

```bash
npm run install:all
```

### 4. Run the Applications

Start the backend API server (default `http://localhost:5000`):

```bash
npm run dev:server
```

In a second terminal, start the Vite React frontend (default `http://localhost:5173`):

```bash
npm run dev:client
```

### 5. Run Tests & Production Build

- **Backend Jest + Supertest Suite (requires running MySQL `loantrack` database):**
  ```bash
  npm test
  ```
- **Frontend Production Build:**
  ```bash
  npm run build:client
  ```

## API Endpoints

- `GET /api/health` — Express + MySQL health check
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`
- `GET /api/profile`, `PUT /api/profile`
- `GET/POST /api/contacts`, `GET/PUT/DELETE /api/contacts/:id`
- `GET/POST /api/loans`, `GET/PUT/DELETE /api/loans/:id`
- `GET/POST /api/loans/:id/repayments`, `DELETE /api/repayments/:id`
- `POST /api/loans/:id/reminder` — Send SMTP email reminder to the authenticated user's email
- `GET /api/transactions`
- `GET /api/dashboard/summary`
- `GET /api/reports/loans.csv`, `GET /api/reports/transactions.csv`, `GET /api/reports/contacts/:id.csv`

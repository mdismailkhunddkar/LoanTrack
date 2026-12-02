# LoanTrack — Personal Loan Management System

Web-based personal loan management system built as a Software Engineering Lab project.

## Technology Stack

- **Frontend:** React, Vite, JavaScript, Bootstrap 5, Axios, React Router
- **Backend:** Node.js, Express.js
- **Database:** MySQL (`mysql2/promise`)
- **Authentication (M1):** `bcrypt`, `jsonwebtoken` (JWT)
- **Testing:** Jest, Supertest, Postman

## Repository Structure

```text
LoanTrack/
├── .env.example          # Environment variable template (copy to .env)
├── .gitignore
├── package.json          # Root convenience npm scripts
├── README.md
├── client/               # Vite + React + Bootstrap 5 frontend
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── main.jsx
│       ├── components/
│       ├── pages/
│       ├── services/
│       └── styles/
└── server/               # Express + MySQL backend
    ├── db/
    │   └── schema.sql    # Normalized MySQL schema
    ├── jest.config.js
    ├── package.json
    ├── src/
    │   ├── app.js
    │   ├── server.js
    │   ├── config/
    │   ├── middleware/
    │   ├── routes/
    │   └── utils/
    └── tests/
        └── health.test.js
```

## Prerequisites

- **Node.js** (v20+ recommended; tested with v24.14.0)
- **npm** (v10+ recommended)
- **MySQL Server** (8.0+ recommended)

## Setup Instructions

### 1. Configure Environment Variables

Copy `.env.example` to `.env` in the repository root (or `server/.env`) and fill in your local MySQL credentials and JWT secret:

```bash
cp .env.example .env
```

Never commit `.env` or any real database credentials or secrets.

### 2. Initialize the MySQL Database

Ensure MySQL Server is running, then apply `server/db/schema.sql`:

```bash
mysql -u root -p < server/db/schema.sql
```

This creates the `loantrack` database and normalized tables: `users`, `contacts`, `loans`, and `repayments` (with `DECIMAL(12,2)` monetary columns, foreign-key ownership constraints, indexes, and timestamps).

### 3. Install Dependencies

From the repository root:

```bash
npm run install:all
```

Or install each workspace individually:

```bash
cd server && npm install
cd ../client && npm install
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

### 5. Verify Health & Run Tests

- **API Health Endpoint:** `GET http://localhost:5000/api/health`
- **Backend Automated Tests (Jest + Supertest):**
  ```bash
  npm test
  ```
- **Frontend Production Build Check:**
  ```bash
  npm run build:client
  ```

## Project Status (P0 Foundation)

- **Implemented:** Monorepo structure, MySQL schema (`schema.sql`), `mysql2/promise` pool, Express middleware (JSON parsing, restricted CORS, validation helpers, centralized error handling), `GET /api/health`, responsive React + Bootstrap 5 shell with Axios health integration, and Jest/Supertest health endpoint tests.
- **Placeholders (Upcoming Modules):**
  - `M1` Authentication & Profile
  - `M2` Contact Management
  - `M3` Loan Management
  - `M4` Repayment Management
  - `M5` History & Search
  - `M6` Dashboard & Due Dates
  - `M7` Reports (CSV/PDF export)


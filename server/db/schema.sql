-- LoanTrack MySQL Schema (P0 Foundation)
-- Engine: InnoDB | Charset: utf8mb4
--
-- Ownership guarantees:
-- 1. Every contact belongs to a user (contacts.user_id -> users.id).
-- 2. Every loan belongs to a user AND references a contact owned by the same user
--    via composite foreign key (contact_id, user_id) -> contacts(id, user_id).
-- 3. Every repayment belongs to a user AND references a loan owned by the same user
--    via composite foreign key (loan_id, user_id) -> loans(id, user_id).

CREATE DATABASE IF NOT EXISTS loantrack
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE loantrack;

-- 1. Users (M1: Authentication & Profile)
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(30) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Contacts (M2: Contact Management)
CREATE TABLE IF NOT EXISTS contacts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(30) NULL,
  email VARCHAR(255) NULL,
  notes VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_contacts_id_user (id, user_id),
  KEY idx_contacts_user_id (user_id),
  KEY idx_contacts_user_name (user_id, full_name),
  CONSTRAINT fk_contacts_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Loans (M3: Loan Management)
CREATE TABLE IF NOT EXISTS loans (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  contact_id BIGINT UNSIGNED NOT NULL,
  type ENUM('LENT', 'BORROWED') NOT NULL,
  principal_amount DECIMAL(12, 2) NOT NULL,
  remaining_balance DECIMAL(12, 2) NOT NULL,
  status ENUM('ACTIVE', 'PARTIAL', 'SETTLED') NOT NULL DEFAULT 'ACTIVE',
  loan_date DATE NOT NULL,
  due_date DATE NULL,
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_loans_id_user (id, user_id),
  KEY idx_loans_user_status (user_id, status),
  KEY idx_loans_user_type (user_id, type),
  KEY idx_loans_user_due_date (user_id, due_date),
  KEY idx_loans_contact_id (contact_id),
  CONSTRAINT chk_loans_principal_positive CHECK (principal_amount > 0),
  CONSTRAINT chk_loans_balance_range CHECK (remaining_balance >= 0 AND remaining_balance <= principal_amount),
  CONSTRAINT chk_loans_due_date_order CHECK (due_date IS NULL OR due_date >= loan_date),
  CONSTRAINT fk_loans_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_loans_contact_user
    FOREIGN KEY (contact_id, user_id) REFERENCES contacts (id, user_id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Repayments (M4: Repayment Management)
CREATE TABLE IF NOT EXISTS repayments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  loan_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  payment_date DATE NOT NULL,
  notes VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_repayments_user_date (user_id, payment_date),
  KEY idx_repayments_loan_id (loan_id),
  CONSTRAINT chk_repayments_amount_positive CHECK (amount > 0),
  CONSTRAINT fk_repayments_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_repayments_loan_user
    FOREIGN KEY (loan_id, user_id) REFERENCES loans (id, user_id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


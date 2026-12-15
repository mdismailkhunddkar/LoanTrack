const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const env = require('../config/env');
const AppError = require('../utils/AppError');

const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signAccessToken(user) {
  if (!env.jwt.secret) {
    throw new AppError('Server JWT_SECRET is not configured.', 500);
  }
  return jwt.sign(
    { id: user.id, email: user.email },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );
}

function sanitizeUser(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * POST /api/auth/register
 */
async function register(req, res, next) {
  try {
    const fullName = String(req.body.fullName || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const phone = req.body.phone ? String(req.body.phone).trim() : null;

    if (!fullName || fullName.length < 2 || fullName.length > 120) {
      return next(new AppError('Full name must be between 2 and 120 characters.', 400));
    }
    if (!EMAIL_REGEX.test(email)) {
      return next(new AppError('Please provide a valid email address.', 400));
    }
    if (password.length < 8) {
      return next(new AppError('Password must be at least 8 characters long.', 400));
    }
    if (phone && phone.length > 30) {
      return next(new AppError('Phone number cannot exceed 30 characters.', 400));
    }

    const [existing] = await pool.query('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (existing.length > 0) {
      return next(new AppError('An account with this email already exists.', 409));
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const [result] = await pool.query(
      'INSERT INTO users (full_name, email, password_hash, phone) VALUES (?, ?, ?, ?)',
      [fullName, email, passwordHash, phone]
    );

    const [rows] = await pool.query(
      'SELECT id, full_name, email, phone, created_at, updated_at FROM users WHERE id = ?',
      [result.insertId]
    );

    const user = sanitizeUser(rows[0]);
    const token = signAccessToken(user);

    return res.status(201).json({
      status: 'ok',
      user,
      token,
    });
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') {
      return next(new AppError('An account with this email already exists.', 409));
    }
    return next(err);
  }
}

/**
 * POST /api/auth/login
 */
async function login(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!EMAIL_REGEX.test(email) || !password) {
      return next(new AppError('Valid email and password are required.', 400));
    }

    const [rows] = await pool.query(
      'SELECT id, full_name, email, password_hash, phone, created_at, updated_at FROM users WHERE email = ? LIMIT 1',
      [email]
    );

    if (rows.length === 0) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const userRow = rows[0];
    const passwordMatch = await bcrypt.compare(password, userRow.password_hash);
    if (!passwordMatch) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const user = sanitizeUser(userRow);
    const token = signAccessToken(user);

    return res.status(200).json({
      status: 'ok',
      user,
      token,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/logout
 */
function logout(_req, res) {
  return res.status(200).json({
    status: 'ok',
    message: 'Logged out successfully. Discard token on client.',
  });
}

/**
 * GET /api/profile
 */
async function getProfile(req, res, next) {
  try {
    const [rows] = await pool.query(
      'SELECT id, full_name, email, phone, created_at, updated_at FROM users WHERE id = ? LIMIT 1',
      [req.user.id]
    );

    if (rows.length === 0) {
      return next(new AppError('User profile not found.', 404));
    }

    return res.status(200).json({
      status: 'ok',
      user: sanitizeUser(rows[0]),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/profile
 */
async function updateProfile(req, res, next) {
  try {
    const [rows] = await pool.query(
      'SELECT id, full_name, email, password_hash, phone FROM users WHERE id = ? LIMIT 1',
      [req.user.id]
    );

    if (rows.length === 0) {
      return next(new AppError('User profile not found.', 404));
    }

    const currentUser = rows[0];
    const fullName = req.body.fullName !== undefined
      ? String(req.body.fullName).trim()
      : currentUser.full_name;
    const email = req.body.email !== undefined
      ? String(req.body.email).trim().toLowerCase()
      : currentUser.email;
    const phone = req.body.phone !== undefined
      ? (req.body.phone ? String(req.body.phone).trim() : null)
      : currentUser.phone;

    if (!fullName || fullName.length < 2 || fullName.length > 120) {
      return next(new AppError('Full name must be between 2 and 120 characters.', 400));
    }
    if (!EMAIL_REGEX.test(email)) {
      return next(new AppError('Please provide a valid email address.', 400));
    }
    if (phone && phone.length > 30) {
      return next(new AppError('Phone number cannot exceed 30 characters.', 400));
    }

    if (email !== currentUser.email) {
      const [duplicate] = await pool.query(
        'SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1',
        [email, req.user.id]
      );
      if (duplicate.length > 0) {
        return next(new AppError('Another account already uses this email.', 409));
      }
    }

    let nextPasswordHash = currentUser.password_hash;
    if (req.body.newPassword !== undefined && req.body.newPassword !== '') {
      const currentPassword = String(req.body.currentPassword || '');
      const newPassword = String(req.body.newPassword || '');

      if (!currentPassword) {
        return next(new AppError('Current password is required to set a new password.', 400));
      }
      const matches = await bcrypt.compare(currentPassword, currentUser.password_hash);
      if (!matches) {
        return next(new AppError('Current password is incorrect.', 401));
      }
      if (newPassword.length < 8) {
        return next(new AppError('New password must be at least 8 characters long.', 400));
      }
      nextPasswordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    }

    await pool.query(
      'UPDATE users SET full_name = ?, email = ?, phone = ?, password_hash = ? WHERE id = ?',
      [fullName, email, phone, nextPasswordHash, req.user.id]
    );

    const [updatedRows] = await pool.query(
      'SELECT id, full_name, email, phone, created_at, updated_at FROM users WHERE id = ?',
      [req.user.id]
    );

    return res.status(200).json({
      status: 'ok',
      user: sanitizeUser(updatedRows[0]),
    });
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') {
      return next(new AppError('Another account already uses this email.', 409));
    }
    return next(err);
  }
}

module.exports = {
  register,
  login,
  logout,
  getProfile,
  updateProfile,
};


const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');

/**
 * Verifies the Bearer JWT on protected routes and attaches req.user = { id, email }.
 */
function authenticateToken(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  const [scheme, token] = authHeader.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new AppError('Authentication required. Please provide a valid Bearer token.', 401));
  }

  if (!env.jwt.secret) {
    return next(new AppError('Server JWT_SECRET is not configured.', 500));
  }

  try {
    const decoded = jwt.verify(token, env.jwt.secret);
    if (!decoded || !decoded.id) {
      return next(new AppError('Invalid authentication token.', 401));
    }

    req.user = {
      id: Number(decoded.id),
      email: decoded.email,
    };
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Session expired. Please log in again.', 401));
    }
    return next(new AppError('Invalid authentication token.', 401));
  }
}

module.exports = authenticateToken;


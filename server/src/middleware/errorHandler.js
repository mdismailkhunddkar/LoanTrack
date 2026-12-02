const AppError = require('../utils/AppError');

/**
 * Handles requests to undefined API routes.
 */
function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

/**
 * Centralized Express error handler.
 * Normalizes malformed JSON, CORS rejections, operational AppErrors, and unexpected failures.
 */
function errorHandler(err, _req, res, _next) {
  // Handle invalid JSON payloads sent by clients.
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid JSON payload in request body.',
    });
  }

  const statusCode = err.statusCode || 500;
  const isServerError = statusCode >= 500;

  if (isServerError && process.env.NODE_ENV !== 'test') {
    console.error('[Error]', err);
  }

  const payload = {
    status: 'error',
    message: isServerError && !err.isOperational
      ? 'Internal server error.'
      : err.message,
  };

  if (err.details) {
    payload.details = err.details;
  }

  return res.status(statusCode).json(payload);
}

module.exports = {
  notFoundHandler,
  errorHandler,
};


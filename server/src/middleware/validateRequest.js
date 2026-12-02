const AppError = require('../utils/AppError');

/**
 * Ensures request body is a plain non-empty object when JSON input is expected.
 */
function requireJsonBody(req, _res, next) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return next(new AppError('Request body must be a JSON object.', 400));
  }
  return next();
}

/**
 * Validates that all specified required fields are present and non-empty strings/values.
 */
function requireFields(fields) {
  return (req, _res, next) => {
    const body = req.body || {};
    const missing = fields.filter((field) => {
      const value = body[field];
      return value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
    });

    if (missing.length > 0) {
      return next(
        new AppError('Missing required fields.', 400, {
          missingFields: missing,
        })
      );
    }

    return next();
  };
}

/**
 * Validates that a route parameter (e.g., :id) is a positive integer.
 */
function validatePositiveIntParam(paramName = 'id') {
  return (req, _res, next) => {
    const raw = req.params[paramName];
    if (!/^[1-9]\d*$/.test(String(raw || ''))) {
      return next(new AppError(`Invalid route parameter: ${paramName} must be a positive integer.`, 400));
    }
    return next();
  };
}

module.exports = {
  requireJsonBody,
  requireFields,
  validatePositiveIntParam,
};


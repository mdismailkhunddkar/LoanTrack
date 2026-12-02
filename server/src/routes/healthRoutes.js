const express = require('express');
const { checkDatabaseHealth } = require('../config/db');

const router = express.Router();

/**
 * GET /api/health
 * Checks API server responsiveness and MySQL database connectivity.
 */
router.get('/', async (_req, res) => {
  const dbHealth = await checkDatabaseHealth();
  const timestamp = new Date().toISOString();

  if (!dbHealth.connected) {
    return res.status(503).json({
      status: 'degraded',
      service: 'loantrack-api',
      timestamp,
      database: {
        status: 'disconnected',
        database: dbHealth.database || null,
        error: dbHealth.error,
      },
    });
  }

  return res.status(200).json({
    status: 'ok',
    service: 'loantrack-api',
    timestamp,
    database: {
      status: 'connected',
      database: dbHealth.database,
    },
  });
});

module.exports = router;


const mysql = require('mysql2/promise');
const env = require('./env');

// Create a reusable MySQL connection pool configured purely from environment variables.
const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user || undefined,
  password: env.db.password,
  database: env.db.name,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 5000,
});

/**
 * Verifies MySQL connectivity with a lightweight query.
 * Returns structured diagnostics without exposing credentials.
 */
async function checkDatabaseHealth() {
  if (!env.db.host || !env.db.user || !env.db.name) {
    return {
      connected: false,
      error: 'Database configuration incomplete. Check DB_HOST, DB_USER, and DB_NAME in .env.',
    };
  }

  try {
    await pool.query('SELECT 1 AS ok');
    return {
      connected: true,
      database: env.db.name,
      host: env.db.host,
      port: env.db.port,
    };
  } catch (err) {
    const code = err && err.code ? `${err.code}: ` : '';
    const message = err && err.message ? err.message : 'Unknown database error';
    return {
      connected: false,
      database: env.db.name,
      host: env.db.host,
      port: env.db.port,
      error: `${code}${message}`,
    };
  }
}

module.exports = {
  pool,
  checkDatabaseHealth,
};


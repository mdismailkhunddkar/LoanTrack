const app = require('./app');
const env = require('./config/env');
const { checkDatabaseHealth } = require('./config/db');

async function startServer() {
  const server = app.listen(env.port, () => {
    console.log(`LoanTrack API server listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  // Probe database on startup so connection issues are surfaced immediately in logs.
  const dbHealth = await checkDatabaseHealth();
  if (dbHealth.connected) {
    console.log(`MySQL connected: ${dbHealth.database} (${dbHealth.host}:${dbHealth.port})`);
  } else {
    console.warn(`MySQL connection check failed: ${dbHealth.error}`);
  }

  return server;
}

startServer();


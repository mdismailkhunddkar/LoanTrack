const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

// Load server/.env first if present, otherwise fall back to monorepo root .env.
const candidateEnvPaths = [
  path.resolve(__dirname, '../../.env'),
  path.resolve(__dirname, '../../../.env'),
];

for (const envPath of candidateEnvPaths) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
    break;
  }
}

const parsedPort = Number.parseInt(process.env.PORT || '5000', 10);
const parsedDbPort = Number.parseInt(process.env.DB_PORT || '3306', 10);

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number.isNaN(parsedPort) ? 5000 : parsedPort,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number.isNaN(parsedDbPort) ? 3306 : parsedDbPort,
    user: process.env.DB_USER || '',
    password: process.env.DB_PASSWORD,
    name: process.env.DB_NAME || 'loantrack',
  },
  jwt: {
    secret: process.env.JWT_SECRET || '',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
};

module.exports = env;


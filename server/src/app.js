const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const AppError = require('./utils/AppError');
const healthRoutes = require('./routes/healthRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Restrict CORS to explicitly configured frontend origins (comma-separated in CLIENT_ORIGIN).
const allowedOrigins = env.clientOrigin
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests (e.g., curl, Postman, Supertest) with no Origin header.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new AppError(`CORS policy blocked origin: ${origin}`, 403));
    },
    credentials: true,
  })
);

// Parse incoming JSON payloads with a reasonable size limit.
app.use(express.json({ limit: '1mb' }));

// API Routes
app.use('/api/health', healthRoutes);

// 404 and centralized error handling
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;


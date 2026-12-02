// Ensure deterministic test database environment variables before loading app/db modules.
process.env.DB_HOST = process.env.DB_HOST || '127.0.0.1';
process.env.DB_USER = process.env.DB_USER || 'test_user';
process.env.DB_NAME = process.env.DB_NAME || 'loantrack_test';

const request = require('supertest');
const env = require('../src/config/env');
const { pool } = require('../src/config/db');
const app = require('../src/app');

describe('Backend Health & Core Middleware', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('GET /api/health returns 200 when MySQL query succeeds', async () => {
    jest.spyOn(pool, 'query').mockResolvedValueOnce([[{ ok: 1 }], []]);

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.service).toBe('loantrack-api');
    expect(response.body.database).toEqual(
      expect.objectContaining({
        status: 'connected',
      })
    );
    expect(typeof response.body.timestamp).toBe('string');
  });

  test('GET /api/health returns 503 when MySQL connection fails', async () => {
    const dbError = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:3306'), {
      code: 'ECONNREFUSED',
    });
    jest.spyOn(pool, 'query').mockRejectedValueOnce(dbError);

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body.status).toBe('degraded');
    expect(response.body.database.status).toBe('disconnected');
    expect(response.body.database.error).toContain('ECONNREFUSED');
  });

  test('GET /api/health returns 503 with clear error when DB_USER is missing', async () => {
    const originalUser = env.db.user;
    env.db.user = '';

    try {
      const response = await request(app).get('/api/health');
      expect(response.status).toBe(503);
      expect(response.body.status).toBe('degraded');
      expect(response.body.database.status).toBe('disconnected');
      expect(response.body.database.error).toContain('Database configuration incomplete');
    } finally {
      env.db.user = originalUser;
    }
  });

  test('Unknown route returns 404 JSON error', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual(
      expect.objectContaining({
        status: 'error',
      })
    );
  });

  test('Malformed JSON request body returns 400 JSON error', async () => {
    const response = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"brokenJson": ');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      status: 'error',
      message: 'Invalid JSON payload in request body.',
    });
  });

  test('CORS blocks unapproved browser origin with 403', async () => {
    const response = await request(app)
      .get('/api/health')
      .set('Origin', 'https://untrusted.example.com');

    expect(response.status).toBe(403);
    expect(response.body.status).toBe('error');
  });
});

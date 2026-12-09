process.env.DB_HOST = process.env.DB_HOST || '127.0.0.1';
process.env.DB_PORT = process.env.DB_PORT || '3306';
process.env.DB_USER = process.env.DB_USER || 'root';
process.env.DB_NAME = process.env.DB_NAME || 'loantrack';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'jest-concurrency-security-secret';

const request = require('supertest');
const { pool, checkDatabaseHealth } = require('../src/config/db');
const app = require('../src/app');

describe('Concurrency, Strict Isolation, Invalid Inputs, and DB Failure Handling', () => {
  const createdUserIds = [];
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  let dbAvailable = false;
  let tokenA = '';
  let tokenB = '';
  let contactAId = null;
  let loanAId = null;

  beforeAll(async () => {
    const health = await checkDatabaseHealth();
    dbAvailable = health.connected;
    if (!dbAvailable) {
      throw new Error(`MySQL must be running for concurrency/security tests: ${health.error}`);
    }

    const regA = await request(app).post('/api/auth/register').send({
      fullName: 'Concurrency Alice',
      email: `conc.alice.${suffix}@example.com`,
      password: 'Password123!',
    });
    tokenA = regA.body.token;
    createdUserIds.push(regA.body.user.id);

    const regB = await request(app).post('/api/auth/register').send({
      fullName: 'Isolation Bob',
      email: `conc.bob.${suffix}@example.com`,
      password: 'Password123!',
    });
    tokenB = regB.body.token;
    createdUserIds.push(regB.body.user.id);

    const contactRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ fullName: 'Shared Name Guard' });
    contactAId = contactRes.body.contact.id;

    const loanRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        contactId: contactAId,
        type: 'LENT',
        principalAmount: '500.00',
        loanDate: '2026-12-01',
        dueDate: '2026-12-25',
      });
    loanAId = loanRes.body.loan.id;
  });

  afterAll(async () => {
    try {
      if (dbAvailable && createdUserIds.length > 0) {
        await pool.query('DELETE FROM loans WHERE user_id IN (?)', [createdUserIds]);
        await pool.query('DELETE FROM users WHERE id IN (?)', [createdUserIds]);
      }
    } finally {
      await pool.end();
    }
  });

  test('Concurrent partial repayments never overpay or corrupt remaining_balance', async () => {
    // 5 parallel repayments of 200.00 against a 500.00 loan:
    // Exactly 2 must succeed (201, total 400.00) and 3 must fail (400), leaving 100.00.
    const requests = Array.from({ length: 5 }, (_, idx) =>
      request(app)
        .post(`/api/loans/${loanAId}/repayments`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          amount: '200.00',
          paymentDate: '2026-12-02',
          notes: `Parallel #${idx + 1}`,
        })
    );

    const responses = await Promise.all(requests);
    const created = responses.filter((r) => r.status === 201);
    const rejected = responses.filter((r) => r.status === 400);

    expect(created).toHaveLength(2);
    expect(rejected).toHaveLength(3);

    const loanDetail = await request(app)
      .get(`/api/loans/${loanAId}`)
      .set('Authorization', `Bearer ${tokenA}`);

    expect(loanDetail.status).toBe(200);
    expect(loanDetail.body.loan.remainingBalance).toBe('100.00');
    expect(loanDetail.body.loan.status).toBe('PARTIAL');
    expect(loanDetail.body.repayments).toHaveLength(2);
  });

  test('Concurrent full settlements on remaining 100.00 allow exactly one winner', async () => {
    const [r1, r2] = await Promise.all([
      request(app)
        .post(`/api/loans/${loanAId}/repayments`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ amount: '100.00', paymentDate: '2026-12-02', notes: 'Winner A' }),
      request(app)
        .post(`/api/loans/${loanAId}/repayments`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ amount: '100.00', paymentDate: '2026-12-02', notes: 'Winner B' }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 400]);

    const loanDetail = await request(app)
      .get(`/api/loans/${loanAId}`)
      .set('Authorization', `Bearer ${tokenA}`);

    expect(loanDetail.body.loan.remainingBalance).toBe('0.00');
    expect(loanDetail.body.loan.status).toBe('SETTLED');
    expect(loanDetail.body.repayments).toHaveLength(3);
  });

  test('Strict cross-user isolation across contacts, loans, repayments, transactions, and CSV', async () => {
    const loanDetailA = await request(app)
      .get(`/api/loans/${loanAId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    const repaymentAId = loanDetailA.body.repayments[0].id;

    // Bob cannot view/edit/delete Alice's contact, loan, or repayments
    expect((await request(app).get(`/api/contacts/${contactAId}`).set('Authorization', `Bearer ${tokenB}`)).status).toBe(404);
    expect((await request(app).put(`/api/contacts/${contactAId}`).set('Authorization', `Bearer ${tokenB}`).send({ fullName: 'Hacked' })).status).toBe(404);
    expect((await request(app).delete(`/api/contacts/${contactAId}`).set('Authorization', `Bearer ${tokenB}`)).status).toBe(404);

    expect((await request(app).get(`/api/loans/${loanAId}`).set('Authorization', `Bearer ${tokenB}`)).status).toBe(404);
    expect((await request(app).put(`/api/loans/${loanAId}`).set('Authorization', `Bearer ${tokenB}`).send({ notes: 'Hacked' })).status).toBe(404);
    expect((await request(app).delete(`/api/loans/${loanAId}`).set('Authorization', `Bearer ${tokenB}`)).status).toBe(404);
    expect((await request(app).get(`/api/loans/${loanAId}/repayments`).set('Authorization', `Bearer ${tokenB}`)).status).toBe(404);
    expect((await request(app).post(`/api/loans/${loanAId}/repayments`).set('Authorization', `Bearer ${tokenB}`).send({ amount: '10.00', paymentDate: '2026-12-02' })).status).toBe(404);
    expect((await request(app).delete(`/api/repayments/${repaymentAId}`).set('Authorization', `Bearer ${tokenB}`)).status).toBe(404);

    // Bob's transactions and CSV reports contain zero Alice data
    const bobTx = await request(app).get('/api/transactions').set('Authorization', `Bearer ${tokenB}`);
    expect(bobTx.status).toBe(200);
    expect(bobTx.body.transactions).toHaveLength(0);

    const bobCsv = await request(app).get('/api/reports/loans.csv').set('Authorization', `Bearer ${tokenB}`);
    expect(bobCsv.status).toBe(200);
    expect(bobCsv.text).not.toContain('Shared Name Guard');
  });

  test('Invalid inputs, missing/invalid JWT, and invalid route params return clean 400/401 errors', async () => {
    // Missing and invalid auth
    expect((await request(app).get('/api/loans')).status).toBe(401);
    expect((await request(app).get('/api/loans').set('Authorization', 'Bearer invalid.jwt.token')).status).toBe(401);

    // Invalid route params
    expect((await request(app).get('/api/loans/notanid').set('Authorization', `Bearer ${tokenA}`)).status).toBe(400);
    expect((await request(app).get('/api/contacts/0').set('Authorization', `Bearer ${tokenA}`)).status).toBe(400);

    // Invalid loan inputs: negative amount, 3 decimals, bad date, dueDate < loanDate, invalid type
    const badPayloads = [
      { contactId: contactAId, type: 'GIFT', principalAmount: '100.00', loanDate: '2026-12-01' },
      { contactId: contactAId, type: 'LENT', principalAmount: '-50.00', loanDate: '2026-12-01' },
      { contactId: contactAId, type: 'LENT', principalAmount: '10.123', loanDate: '2026-12-01' },
      { contactId: contactAId, type: 'LENT', principalAmount: '100.00', loanDate: '2025-02-29' },
      { contactId: contactAId, type: 'LENT', principalAmount: '100.00', loanDate: '2026-12-10', dueDate: '2026-12-01' },
    ];
    for (const payload of badPayloads) {
      const res = await request(app)
        .post('/api/loans')
        .set('Authorization', `Bearer ${tokenA}`)
        .send(payload);
      expect(res.status).toBe(400);
    }
  });

  test('Database query errors return clean 500 JSON without leaking credentials', async () => {
    const spy = jest.spyOn(pool, 'query').mockRejectedValueOnce(new Error('Simulated DB outage'));
    try {
      const res = await request(app)
        .get('/api/contacts')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        status: 'error',
        message: 'Internal server error.',
      });
    } finally {
      spy.mockRestore();
    }
  });
});


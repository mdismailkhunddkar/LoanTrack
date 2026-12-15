process.env.DB_HOST = process.env.DB_HOST || '127.0.0.1';
process.env.DB_PORT = process.env.DB_PORT || '3306';
process.env.DB_USER = process.env.DB_USER || 'root';
process.env.DB_NAME = process.env.DB_NAME || 'loantrack';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'jest-reminder-test-secret';

const mockSendMail = jest.fn();

jest.mock('nodemailer', () => ({
  createTransport: jest.fn(() => ({
    sendMail: mockSendMail,
  })),
}));

const nodemailer = require('nodemailer');
const request = require('supertest');
const env = require('../src/config/env');
const { pool, checkDatabaseHealth } = require('../src/config/db');
const app = require('../src/app');

describe('Loan Email Reminders (POST /api/loans/:id/reminder)', () => {
  const createdUserIds = [];
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const aliceEmail = `rem.alice.${suffix}@example.com`;
  const bobEmail = `rem.bob.${suffix}@example.com`;
  const contactEmail = `contact.person.${suffix}@example.com`;

  let dbAvailable = false;
  let tokenA = '';
  let tokenB = '';
  let overdueLoanId = null;
  let borrowedLoanId = null;
  let settledLoanId = null;

  const originalSmtp = { ...env.smtp };

  beforeAll(async () => {
    const health = await checkDatabaseHealth();
    dbAvailable = health.connected;
    if (!dbAvailable) {
      throw new Error(`MySQL must be running for reminder tests: ${health.error}`);
    }

    const regA = await request(app).post('/api/auth/register').send({
      fullName: 'Reminder Alice',
      email: aliceEmail,
      password: 'Password123!',
    });
    tokenA = regA.body.token;
    createdUserIds.push(regA.body.user.id);

    const regB = await request(app).post('/api/auth/register').send({
      fullName: 'Reminder Bob',
      email: bobEmail,
      password: 'Password123!',
    });
    tokenB = regB.body.token;
    createdUserIds.push(regB.body.user.id);

    const contactRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fullName: 'Tariq Contact',
        email: contactEmail,
      });
    const contactId = contactRes.body.contact.id;

    // Overdue LENT loan
    const overdueRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        contactId,
        type: 'LENT',
        principalAmount: '800.00',
        loanDate: '2026-10-01',
        dueDate: '2026-11-15',
        notes: 'Lab project advance',
      });
    overdueLoanId = overdueRes.body.loan.id;

    // Partial repayment to verify outstanding balance (550.00) is sent
    await request(app)
      .post(`/api/loans/${overdueLoanId}/repayments`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ amount: '250.00', paymentDate: '2026-11-10' });

    // Non-overdue BORROWED loan with no due date
    const borrowedRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        contactId,
        type: 'BORROWED',
        principalAmount: '200.00',
        loanDate: '2026-12-01',
      });
    borrowedLoanId = borrowedRes.body.loan.id;

    // Settled loan
    const settledRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        contactId,
        type: 'LENT',
        principalAmount: '100.00',
        loanDate: '2026-11-01',
      });
    settledLoanId = settledRes.body.loan.id;
    await request(app)
      .post(`/api/loans/${settledLoanId}/repayments`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ amount: '100.00', paymentDate: '2026-11-05' });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    env.smtp = {
      host: 'smtp.example.com',
      port: 587,
      secure: false,
      user: 'noreply@example.com',
      pass: 'mock-smtp-pass',
      from: 'LoanTrack <noreply@example.com>',
    };
    mockSendMail.mockResolvedValue({ messageId: '<mock-msg-1@example.com>' });
  });

  afterAll(async () => {
    env.smtp = originalSmtp;
    try {
      if (dbAvailable && createdUserIds.length > 0) {
        await pool.query('DELETE FROM loans WHERE user_id IN (?)', [createdUserIds]);
        await pool.query('DELETE FROM users WHERE id IN (?)', [createdUserIds]);
      }
    } finally {
      await pool.end();
    }
  });

  test('Sends overdue LENT reminder to authenticated user email (never contact email)', async () => {
    const res = await request(app)
      .post(`/api/loans/${overdueLoanId}/reminder`)
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.recipientEmail).toBe(aliceEmail);
    expect(res.body.messageId).toBe('<mock-msg-1@example.com>');

    expect(nodemailer.createTransport).toHaveBeenCalledTimes(1);
    expect(mockSendMail).toHaveBeenCalledTimes(1);

    const mailArg = mockSendMail.mock.calls[0][0];
    expect(mailArg.to).toBe(aliceEmail);
    expect(mailArg.to).not.toBe(contactEmail);
    expect(mailArg.subject).toContain('OVERDUE');
    expect(mailArg.text).toContain('Tariq Contact');
    expect(mailArg.text).toContain('LENT');
    expect(mailArg.text).toContain('550.00');
    expect(mailArg.text).toContain('2026-11-15');
    expect(mailArg.text).toContain('OVERDUE');
    expect(mailArg.html).toContain('Tariq Contact');
    expect(mailArg.html).toContain('550.00');
  });

  test('Sends active BORROWED reminder with Not set due date', async () => {
    const res = await request(app)
      .post(`/api/loans/${borrowedLoanId}/reminder`)
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    const mailArg = mockSendMail.mock.calls[0][0];
    expect(mailArg.to).toBe(aliceEmail);
    expect(mailArg.text).toContain('BORROWED');
    expect(mailArg.text).toContain('200.00');
    expect(mailArg.text).toContain('Due Date: Not set');
    expect(mailArg.text).not.toContain('OVERDUE');
  });

  test('Rejects unauthenticated request, invalid loan id, settled loan, and cross-user access', async () => {
    const unauth = await request(app).post(`/api/loans/${overdueLoanId}/reminder`);
    expect(unauth.status).toBe(401);

    const badId = await request(app)
      .post('/api/loans/invalid-id/reminder')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(badId.status).toBe(400);

    const settled = await request(app)
      .post(`/api/loans/${settledLoanId}/reminder`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(settled.status).toBe(400);

    const crossUser = await request(app)
      .post(`/api/loans/${overdueLoanId}/reminder`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(crossUser.status).toBe(404);
    expect(mockSendMail).not.toHaveBeenCalled();
  });

  test('Returns 503 with clear error when SMTP is not configured', async () => {
    env.smtp = { host: '', port: 587, secure: false, user: '', pass: '', from: '' };

    const res = await request(app)
      .post(`/api/loans/${overdueLoanId}/reminder`)
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(503);
    expect(res.body.status).toBe('error');
    expect(res.body.message).toContain('Email reminders are not configured');
    expect(mockSendMail).not.toHaveBeenCalled();
  });

  test('Returns 502 with clear error when SMTP sendMail fails', async () => {
    mockSendMail.mockRejectedValueOnce(new Error('535 Authentication credentials invalid'));

    const res = await request(app)
      .post(`/api/loans/${overdueLoanId}/reminder`)
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(502);
    expect(res.body.status).toBe('error');
    expect(res.body.message).toContain('Failed to send email reminder');
    expect(res.body.message).toContain('535 Authentication credentials invalid');
  });
});


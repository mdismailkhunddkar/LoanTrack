process.env.DB_HOST = process.env.DB_HOST || '127.0.0.1';
process.env.DB_PORT = process.env.DB_PORT || '3306';
process.env.DB_USER = process.env.DB_USER || 'root';
process.env.DB_NAME = process.env.DB_NAME || 'loantrack';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'jest-integration-test-secret-key';

const request = require('supertest');
const { pool, checkDatabaseHealth } = require('../src/config/db');
const app = require('../src/app');

describe('LoanTrack M1-M7 End-to-End API Integration (MySQL)', () => {
  const createdUserIds = [];
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  let dbAvailable = false;
  let tokenA = '';
  let tokenB = '';
  let contactAId = null;
  let lentLoanId = null;
  let borrowedLoanId = null;
  let partialRepaymentId = null;

  beforeAll(async () => {
    const health = await checkDatabaseHealth();
    dbAvailable = health.connected;
    if (!dbAvailable) {
      throw new Error(`MySQL must be running for integration tests: ${health.error}`);
    }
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

  test('M1: Register, reject duplicate email, login, view & edit profile, enforce auth', async () => {
    const unauthRes = await request(app).get('/api/profile');
    expect(unauthRes.status).toBe(401);

    const regA = await request(app).post('/api/auth/register').send({
      fullName: 'Alice Test',
      email: `alice.${suffix}@example.com`,
      phone: '01700000001',
      password: 'Password123!',
    });
    expect(regA.status).toBe(201);
    expect(regA.body.token).toBeTruthy();
    expect(regA.body.user.password_hash).toBeUndefined();
    tokenA = regA.body.token;
    createdUserIds.push(regA.body.user.id);

    const dupRes = await request(app).post('/api/auth/register').send({
      fullName: 'Alice Duplicate',
      email: `alice.${suffix}@example.com`,
      password: 'Password123!',
    });
    expect(dupRes.status).toBe(409);

    const regB = await request(app).post('/api/auth/register').send({
      fullName: 'Bob Test',
      email: `bob.${suffix}@example.com`,
      password: 'Password123!',
    });
    expect(regB.status).toBe(201);
    tokenB = regB.body.token;
    createdUserIds.push(regB.body.user.id);

    const badLogin = await request(app).post('/api/auth/login').send({
      email: `alice.${suffix}@example.com`,
      password: 'WrongPassword!',
    });
    expect(badLogin.status).toBe(401);

    const goodLogin = await request(app).post('/api/auth/login').send({
      email: `alice.${suffix}@example.com`,
      password: 'Password123!',
    });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.token).toBeTruthy();

    const profileUpdate = await request(app)
      .put('/api/profile')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fullName: 'Alice Updated',
        phone: '01700000099',
      });
    expect(profileUpdate.status).toBe(200);
    expect(profileUpdate.body.user.fullName).toBe('Alice Updated');
    expect(profileUpdate.body.user.phone).toBe('01700000099');
  });

  test('M2: Contacts CRUD, search, and strict user isolation', async () => {
    const createRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fullName: 'Charlie Friend',
        phone: '01811112222',
        email: 'charlie@example.com',
        notes: 'College classmate',
      });
    expect(createRes.status).toBe(201);
    contactAId = createRes.body.contact.id;

    const searchRes = await request(app)
      .get('/api/contacts?search=Charlie')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.contacts).toHaveLength(1);

    // User B cannot see or edit User A's contact
    const crossGet = await request(app)
      .get(`/api/contacts/${contactAId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(crossGet.status).toBe(404);

    const crossList = await request(app)
      .get('/api/contacts')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(crossList.status).toBe(200);
    expect(crossList.body.contacts).toHaveLength(0);

    const updateRes = await request(app)
      .put(`/api/contacts/${contactAId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ fullName: 'Charlie Updated' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.contact.fullName).toBe('Charlie Updated');
  });

  test('M3: Loans CRUD, cross-user contact protection, and delete restriction', async () => {
    // User B cannot create a loan using User A's contact
    const crossLoan = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        contactId: contactAId,
        type: 'LENT',
        principalAmount: '100.00',
        loanDate: '2026-11-01',
      });
    expect(crossLoan.status).toBe(404);

    // Create overdue LENT loan for User A
    const lentRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        contactId: contactAId,
        type: 'LENT',
        principalAmount: '1000.00',
        loanDate: '2026-10-01',
        dueDate: '2026-11-15',
        notes: 'Emergency medical support',
      });
    expect(lentRes.status).toBe(201);
    expect(lentRes.body.loan.remainingBalance).toBe('1000.00');
    expect(lentRes.body.loan.status).toBe('ACTIVE');
    expect(lentRes.body.loan.isOverdue).toBe(true);
    lentLoanId = lentRes.body.loan.id;

    // Create upcoming BORROWED loan for User A
    const borrowedRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        contactId: contactAId,
        type: 'BORROWED',
        principalAmount: '300.00',
        loanDate: '2026-12-01',
        dueDate: '2099-01-15',
        notes: 'Short-term travel expense',
      });
    expect(borrowedRes.status).toBe(201);
    borrowedLoanId = borrowedRes.body.loan.id;

    // Deleting a contact with existing loans must be blocked (409)
    const delContact = await request(app)
      .delete(`/api/contacts/${contactAId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(delContact.status).toBe(409);
  });

  test('M4: Repayments, partial updates, overpayment rejection, settlement, and undo', async () => {
    // Reject overpayment > principal
    const overpayFirst = await request(app)
      .post(`/api/loans/${lentLoanId}/repayments`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        amount: '1000.01',
        paymentDate: '2026-12-02',
      });
    expect(overpayFirst.status).toBe(400);

    // Partial repayment
    const partialRes = await request(app)
      .post(`/api/loans/${lentLoanId}/repayments`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        amount: '400.00',
        paymentDate: '2026-12-02',
        notes: 'First installment',
      });
    expect(partialRes.status).toBe(201);
    expect(partialRes.body.loanUpdate.remainingBalance).toBe('600.00');
    expect(partialRes.body.loanUpdate.status).toBe('PARTIAL');
    partialRepaymentId = partialRes.body.repayment.id;

    // Reject reducing loan principal below already paid amount (400.00)
    const invalidEdit = await request(app)
      .put(`/api/loans/${lentLoanId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ principalAmount: '350.00' });
    expect(invalidEdit.status).toBe(400);

    // Reject overpayment > remaining (600.00)
    const overpaySecond = await request(app)
      .post(`/api/loans/${lentLoanId}/repayments`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        amount: '600.01',
        paymentDate: '2026-12-02',
      });
    expect(overpaySecond.status).toBe(400);

    // Settle remaining 600.00
    const settleRes = await request(app)
      .post(`/api/loans/${lentLoanId}/repayments`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        amount: '600.00',
        paymentDate: '2026-12-02',
        notes: 'Final installment',
      });
    expect(settleRes.status).toBe(201);
    expect(settleRes.body.loanUpdate.remainingBalance).toBe('0.00');
    expect(settleRes.body.loanUpdate.status).toBe('SETTLED');

    // Reject repayment on settled loan
    const afterSettled = await request(app)
      .post(`/api/loans/${lentLoanId}/repayments`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        amount: '10.00',
        paymentDate: '2026-12-02',
      });
    expect(afterSettled.status).toBe(400);

    // Undo first repayment -> remaining becomes 400.00 and status becomes PARTIAL
    const undoRes = await request(app)
      .delete(`/api/repayments/${partialRepaymentId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(undoRes.status).toBe(200);
    expect(undoRes.body.loanUpdate.remainingBalance).toBe('400.00');
    expect(undoRes.body.loanUpdate.status).toBe('PARTIAL');
  });

  test('M5, M6, M7: Transactions search/filters, Dashboard summary, and CSV export', async () => {
    // M5: Transaction history & filters
    const txAll = await request(app)
      .get('/api/transactions?search=Charlie')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(txAll.status).toBe(200);
    expect(txAll.body.transactions.length).toBe(3); // 2 loans + 1 remaining repayment

    const txRepayOnly = await request(app)
      .get('/api/transactions?eventType=REPAYMENT&type=LENT')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(txRepayOnly.status).toBe(200);
    expect(txRepayOnly.body.transactions).toHaveLength(1);
    expect(txRepayOnly.body.transactions[0].amount).toBe('600.00');

    // M6: Dashboard summary & due dates
    // Active LENT remaining = 400.00 (overdue); Active BORROWED remaining = 300.00 (upcoming)
    const dashRes = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.summary).toEqual({
      totalReceivable: '400.00',
      totalPayable: '300.00',
      netBalance: '100.00',
      activeLentCount: 1,
      activeBorrowedCount: 1,
      settledCount: 0,
      overdueCount: 1,
    });
    expect(dashRes.body.overdueLoans).toHaveLength(1);
    expect(dashRes.body.upcomingDueLoans).toHaveLength(1);
    expect(dashRes.body.upcomingDueLoans[0].id).toBe(borrowedLoanId);

    // User B sees an empty isolated dashboard
    const dashB = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(dashB.status).toBe(200);
    expect(dashB.body.summary.totalReceivable).toBe('0.00');
    expect(dashB.body.summary.totalPayable).toBe('0.00');

    // M7: CSV export
    const loansCsv = await request(app)
      .get('/api/reports/loans.csv')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(loansCsv.status).toBe(200);
    expect(loansCsv.headers['content-type']).toContain('text/csv');
    expect(loansCsv.text).toContain('"Loan ID","Contact","Type"');
    expect(loansCsv.text).toContain('Charlie Updated');

    const txCsv = await request(app)
      .get('/api/reports/transactions.csv')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(txCsv.status).toBe(200);
    expect(txCsv.headers['content-type']).toContain('text/csv');
    expect(txCsv.text).toContain('"Entry ID","Event Type","Direction"');

    // M2 + M7: Contact details (per-contact balances + loans + transactions) and Contact Statement CSV
    const contactDetail = await request(app)
      .get(`/api/contacts/${contactAId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(contactDetail.status).toBe(200);
    expect(contactDetail.body.contact.receivableBalance).toBe('400.00');
    expect(contactDetail.body.contact.payableBalance).toBe('300.00');
    expect(contactDetail.body.contact.netBalance).toBe('100.00');
    expect(contactDetail.body.loans).toHaveLength(2);
    expect(contactDetail.body.transactions).toHaveLength(3);

    const contactCsv = await request(app)
      .get(`/api/reports/contacts/${contactAId}.csv`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(contactCsv.status).toBe(200);
    expect(contactCsv.headers['content-type']).toContain('text/csv');
    expect(contactCsv.text).toContain('"Contact Statement","Charlie Updated"');
    expect(contactCsv.text).toContain('"Total Receivable","400.00","Total Payable","300.00","Net Balance","100.00"');

    const contactCsvForbidden = await request(app)
      .get(`/api/reports/contacts/${contactAId}.csv`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(contactCsvForbidden.status).toBe(404);
  });
});

const express = require('express');
const authenticateToken = require('../middleware/authMiddleware');
const {
  listLoans,
  getLoan,
  createLoan,
  updateLoan,
  deleteLoan,
} = require('../controllers/loanController');
const {
  listRepayments,
  createRepayment,
} = require('../controllers/repaymentController');
const { sendLoanReminder } = require('../controllers/reminderController');
const {
  requireJsonBody,
  requireFields,
  validatePositiveIntParam,
} = require('../middleware/validateRequest');

const router = express.Router();

router.use(authenticateToken);

router.get('/', listLoans);
router.post('/', requireJsonBody, requireFields(['contactId', 'type', 'principalAmount', 'loanDate']), createLoan);
router.get('/:id', validatePositiveIntParam('id'), getLoan);
router.put('/:id', validatePositiveIntParam('id'), requireJsonBody, updateLoan);
router.delete('/:id', validatePositiveIntParam('id'), deleteLoan);

router.get('/:id/repayments', validatePositiveIntParam('id'), listRepayments);
router.post(
  '/:id/repayments',
  validatePositiveIntParam('id'),
  requireJsonBody,
  requireFields(['amount', 'paymentDate']),
  createRepayment
);
router.post('/:id/reminder', validatePositiveIntParam('id'), sendLoanReminder);

module.exports = router;


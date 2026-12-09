const express = require('express');
const authenticateToken = require('../middleware/authMiddleware');
const { validatePositiveIntParam } = require('../middleware/validateRequest');
const {
  exportLoansCsv,
  exportTransactionsCsv,
  exportContactStatementCsv,
} = require('../controllers/reportController');

const router = express.Router();

router.use(authenticateToken);
router.get('/loans.csv', exportLoansCsv);
router.get('/transactions.csv', exportTransactionsCsv);
router.get('/contacts/:id.csv', validatePositiveIntParam('id'), exportContactStatementCsv);

module.exports = router;


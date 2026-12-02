const express = require('express');
const authenticateToken = require('../middleware/authMiddleware');
const { exportLoansCsv, exportTransactionsCsv } = require('../controllers/reportController');

const router = express.Router();

router.use(authenticateToken);
router.get('/loans.csv', exportLoansCsv);
router.get('/transactions.csv', exportTransactionsCsv);

module.exports = router;

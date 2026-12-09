const express = require('express');
const authenticateToken = require('../middleware/authMiddleware');
const { listTransactions } = require('../controllers/transactionController');

const router = express.Router();

router.use(authenticateToken);
router.get('/', listTransactions);

module.exports = router;


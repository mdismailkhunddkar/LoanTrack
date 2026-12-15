const express = require('express');
const authenticateToken = require('../middleware/authMiddleware');
const { getDashboardSummary } = require('../controllers/dashboardController');

const router = express.Router();

router.use(authenticateToken);
router.get('/summary', getDashboardSummary);

module.exports = router;


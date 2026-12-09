const express = require('express');
const authenticateToken = require('../middleware/authMiddleware');
const { deleteRepayment } = require('../controllers/repaymentController');
const { validatePositiveIntParam } = require('../middleware/validateRequest');

const router = express.Router();

router.use(authenticateToken);
router.delete('/:id', validatePositiveIntParam('id'), deleteRepayment);

module.exports = router;


const express = require('express');
const authenticateToken = require('../middleware/authMiddleware');
const { getProfile, updateProfile } = require('../controllers/authController');
const { requireJsonBody } = require('../middleware/validateRequest');

const router = express.Router();

router.use(authenticateToken);
router.get('/', getProfile);
router.put('/', requireJsonBody, updateProfile);

module.exports = router;


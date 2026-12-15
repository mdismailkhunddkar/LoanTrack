const express = require('express');
const { register, login, logout } = require('../controllers/authController');
const { requireJsonBody, requireFields } = require('../middleware/validateRequest');

const router = express.Router();

router.post('/register', requireJsonBody, requireFields(['fullName', 'email', 'password']), register);
router.post('/login', requireJsonBody, requireFields(['email', 'password']), login);
router.post('/logout', logout);

module.exports = router;


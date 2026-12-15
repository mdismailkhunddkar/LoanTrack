const express = require('express');
const authenticateToken = require('../middleware/authMiddleware');
const {
  listContacts,
  getContact,
  createContact,
  updateContact,
  deleteContact,
} = require('../controllers/contactController');
const {
  requireJsonBody,
  requireFields,
  validatePositiveIntParam,
} = require('../middleware/validateRequest');

const router = express.Router();

router.use(authenticateToken);

router.get('/', listContacts);
router.post('/', requireJsonBody, requireFields(['fullName']), createContact);
router.get('/:id', validatePositiveIntParam('id'), getContact);
router.put('/:id', validatePositiveIntParam('id'), requireJsonBody, updateContact);
router.delete('/:id', validatePositiveIntParam('id'), deleteContact);

module.exports = router;


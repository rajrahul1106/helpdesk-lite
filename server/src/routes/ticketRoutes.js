const express = require('express');
const { createTicket, listTickets, getTicket } = require('../controllers/ticketController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  ticketIdRule,
  createTicketRules,
  listTicketRules,
} = require('../validators/ticketRules');

const router = express.Router();

// Every ticket route needs a logged-in user
router.use(protect);

router.get('/', listTicketRules, validate, listTickets);
router.post('/', authorize('customer'), createTicketRules, validate, createTicket);
router.get('/:id', ticketIdRule, validate, getTicket);

module.exports = router;
const express = require('express');
const {
  createTicket,
  listTickets,
  getTicket,
  assignTicket,
  updateStatus,
  updatePriority,
} = require('../controllers/ticketController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  ticketIdRule,
  createTicketRules,
  listTicketRules,
  assignRules,
  statusRules,
  priorityRules,
} = require('../validators/ticketRules');

const router = express.Router();

// Every ticket route needs a logged-in user
router.use(protect);

router.get('/', listTicketRules, validate, listTickets);
router.post('/', authorize('customer'), createTicketRules, validate, createTicket);
router.get('/:id', ticketIdRule, validate, getTicket);

// Role checks are required here: findVisibleTicket also finds a customer's
// own tickets, so without authorize() customers could change them.
router.patch('/:id/assign', authorize('admin'), assignRules, validate, assignTicket);
router.patch('/:id/status', authorize('admin', 'agent'), statusRules, validate, updateStatus);
router.patch('/:id/priority', authorize('admin', 'agent'), priorityRules, validate, updatePriority);

module.exports = router;
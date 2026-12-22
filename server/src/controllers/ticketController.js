const { Ticket } = require('../models/Ticket');
const AppError = require('../utils/AppError');

// Which tickets a user is allowed to see. Every ticket query uses this.
function ticketScope(user) {
  if (user.role === 'admin') return {};
  if (user.role === 'agent') return { assignedTo: user._id };
  return { createdBy: user._id };
}

// Replace user ids with name and email in responses
const POPULATE = [
  { path: 'createdBy', select: 'name email' },
  { path: 'assignedTo', select: 'name email' },
];

// Find one ticket the user may see, or throw 404.
// Returns 404 (not 403) so users can't tell whether someone else's ticket exists.
async function findVisibleTicket(id, user) {
  const ticket = await Ticket.findOne({ _id: id, ...ticketScope(user) });
  if (!ticket) {
    throw new AppError('Ticket not found', 404);
  }
  return ticket;
}

// POST /api/tickets  (customer)
async function createTicket(req, res) {
  const { title, description, category, priority } = req.body || {};

  // createdBy comes from the token. status, assignedTo and createdBy
  // in the request body are ignored.
  const ticket = await Ticket.create({
    title,
    description,
    category,
    priority,
    createdBy: req.user._id,
  });
  await ticket.populate(POPULATE);

  res.status(201).json({ success: true, data: { ticket } });
}

// GET /api/tickets  (all roles, scoped)
async function listTickets(req, res) {
  const filter = { ...ticketScope(req.user) };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.priority) filter.priority = req.query.priority;

  const tickets = await Ticket.find(filter)
    .populate(POPULATE)
    .sort({ createdAt: -1 });

  res.json({ success: true, data: { count: tickets.length, tickets } });
}

// GET /api/tickets/:id  (all roles, scoped)
async function getTicket(req, res) {
  const ticket = await findVisibleTicket(req.params.id, req.user);
  await ticket.populate(POPULATE);

  res.json({ success: true, data: { ticket } });
}

module.exports = { createTicket, listTickets, getTicket, ticketScope, findVisibleTicket };
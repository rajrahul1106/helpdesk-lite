const { Ticket, NEXT_STATUS } = require('../models/Ticket');
const User = require('../models/User');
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

// PATCH /api/tickets/:id/assign  (admin)
async function assignTicket(req, res) {
  const { agentId } = req.body || {};
  const ticket = await findVisibleTicket(req.params.id, req.user);

  if (ticket.status === 'Closed') {
    throw new AppError('Closed tickets cannot be assigned', 400);
  }

  const agent = await User.findById(agentId);
  if (!agent || agent.role !== 'agent') {
    throw new AppError('Tickets can only be assigned to an existing agent', 400);
  }

  ticket.assignedTo = agent._id;
  await ticket.save();
  await ticket.populate(POPULATE);

  res.json({ success: true, data: { ticket } });
}

// PATCH /api/tickets/:id/status  (admin, assigned agent)
async function updateStatus(req, res) {
  const { status } = req.body || {};
  const ticket = await findVisibleTicket(req.params.id, req.user);

  if (!ticket.assignedTo) {
    throw new AppError('Ticket must be assigned before its status can change', 400);
  }
  if (status !== NEXT_STATUS[ticket.status]) {
    throw new AppError(`Cannot change status from ${ticket.status} to ${status}`, 400);
  }

  ticket.status = status;
  await ticket.save(); // the pre('save') hook sets resolvedAt
  await ticket.populate(POPULATE);

  res.json({ success: true, data: { ticket } });
}

// PATCH /api/tickets/:id/priority  (admin, assigned agent)
async function updatePriority(req, res) {
  const { priority } = req.body || {};
  const ticket = await findVisibleTicket(req.params.id, req.user);

  if (ticket.status === 'Closed') {
    throw new AppError('Closed tickets cannot be changed', 400);
  }

  ticket.priority = priority;
  await ticket.save();
  await ticket.populate(POPULATE);

  res.json({ success: true, data: { ticket } });
}

module.exports = {
  createTicket,
  listTickets,
  getTicket,
  assignTicket,
  updateStatus,
  updatePriority,
  ticketScope,
  findVisibleTicket,
};
const Comment = require('../models/Comment');
const AppError = require('../utils/AppError');
const { findVisibleTicket } = require('./ticketController');

// Show who wrote each comment. Email is left out on purpose:
// customers don't need agents' emails, and vice versa.
const AUTHOR = { path: 'author', select: 'name role' };

// GET /api/tickets/:id/comments  (anyone who can see the ticket)
async function listComments(req, res) {
  const ticket = await findVisibleTicket(req.params.id, req.user);

  const comments = await Comment.find({ ticket: ticket._id })
    .populate(AUTHOR)
    .sort({ createdAt: 1, _id: 1 }); // oldest first; _id breaks ties within the same millisecond

  res.json({ success: true, data: { count: comments.length, comments } });
}

// POST /api/tickets/:id/comments  (anyone who can see the ticket)
async function addComment(req, res) {
  const { text } = req.body || {};
  const ticket = await findVisibleTicket(req.params.id, req.user);

  if (ticket.status === 'Closed') {
    throw new AppError('Cannot comment on a closed ticket', 400);
  }

  // ticket and author come from the server, never from the request body
  const comment = await Comment.create({
    ticket: ticket._id,
    author: req.user._id,
    text,
  });
  await comment.populate(AUTHOR);

  res.status(201).json({ success: true, data: { comment } });
}

module.exports = { listComments, addComment };
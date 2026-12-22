const { body, query, param } = require('express-validator');
const { CATEGORIES, PRIORITIES, STATUSES } = require('../models/Ticket');

// :id in the URL must be a valid MongoDB ObjectId
const ticketIdRule = [
  param('id').isMongoId().withMessage('Invalid ticket id'),
];

// POST /api/tickets
const createTicketRules = [
  body('title')
    .exists({ values: 'null' }).withMessage('Title is required').bail()
    .isString().withMessage('Title must be a string').bail()
    .trim()
    .isLength({ min: 5, max: 100 }).withMessage('Title must be 5 to 100 characters'),

  body('description')
    .exists({ values: 'null' }).withMessage('Description is required').bail()
    .isString().withMessage('Description must be a string').bail()
    .trim()
    .isLength({ min: 10, max: 1000 }).withMessage('Description must be 10 to 1000 characters'),

  body('category')
    .exists({ values: 'null' }).withMessage('Category is required').bail()
    .isIn(CATEGORIES).withMessage(`Category must be one of: ${CATEGORIES.join(', ')}`),

  // Optional: defaults to Medium in the model
  body('priority')
    .optional()
    .isIn(PRIORITIES).withMessage(`Priority must be one of: ${PRIORITIES.join(', ')}`),
];

// GET /api/tickets?status=...&priority=...
const listTicketRules = [
  query('status')
    .optional()
    .isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  query('priority')
    .optional()
    .isIn(PRIORITIES).withMessage(`Priority must be one of: ${PRIORITIES.join(', ')}`),
];

module.exports = { ticketIdRule, createTicketRules, listTicketRules };
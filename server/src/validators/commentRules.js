const { body } = require('express-validator');
const { ticketIdRule } = require('./ticketRules');

// POST /api/tickets/:id/comments
const addCommentRules = [
  ...ticketIdRule,
  body('text')
    .exists({ values: 'null' }).withMessage('Comment text is required').bail()
    .isString().withMessage('Comment must be a string').bail()
    .trim()
    .isLength({ min: 1, max: 500 }).withMessage('Comment must be 1 to 500 characters'),
];

module.exports = { addCommentRules };
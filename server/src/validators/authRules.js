const { body } = require('express-validator');

// Same email pattern as the User model
const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

// .bail() stops a field's checks at the first failure,
// so each field returns only one error message.
// isString() must come before trim(), because trim() turns other values into strings.

// Used by POST /api/auth/register and POST /api/users/agents
const registerRules = [
  body('name')
    .exists({ values: 'null' }).withMessage('Name is required').bail()
    .isString().withMessage('Name must be a string').bail()
    .trim()
    .notEmpty().withMessage('Name is required').bail()
    .isLength({ min: 2 }).withMessage('Name must be at least 2 characters').bail()
    .isLength({ max: 50 }).withMessage('Name cannot exceed 50 characters'),

  body('email')
    .exists({ values: 'null' }).withMessage('Email is required').bail()
    .isString().withMessage('Email must be a string').bail()
    .trim()
    .toLowerCase()
    .notEmpty().withMessage('Email is required').bail()
    .matches(EMAIL_PATTERN).withMessage('Please provide a valid email'),

  body('password')
    .exists({ values: 'null' }).withMessage('Password is required').bail()
    .isString().withMessage('Password must be a string').bail()
    .notEmpty().withMessage('Password is required').bail()
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters').bail()
    // bcrypt only uses the first 72 bytes of a password
    .isLength({ max: 72 }).withMessage('Password cannot exceed 72 characters'),
];

// Login has no length rule: a wrong password should get the same
// "Invalid email or password" answer from the controller.
const loginRules = [
  body('email')
    .exists({ values: 'null' }).withMessage('Email is required').bail()
    .isString().withMessage('Email must be a string').bail()
    .trim()
    .toLowerCase()
    .notEmpty().withMessage('Email is required').bail()
    .matches(EMAIL_PATTERN).withMessage('Please provide a valid email'),

  body('password')
    .exists({ values: 'null' }).withMessage('Password is required').bail()
    .isString().withMessage('Password must be a string').bail()
    .notEmpty().withMessage('Password is required'),
];

module.exports = { registerRules, loginRules };
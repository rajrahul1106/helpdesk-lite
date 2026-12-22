const { validationResult } = require('express-validator');

// Runs after express-validator rules in a route.
// If any rule failed, stop here and return 400 with every problem listed.
function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  res.status(400).json({
    success: false,
    message: 'Validation failed',
    errors: result.array().map((e) => ({ field: e.path, message: e.msg })),
  });
}

module.exports = validate;
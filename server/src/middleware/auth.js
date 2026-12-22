const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

// Checks the token and attaches the logged-in user to req.user
async function protect(req, res, next) {
  // Expected header format: "Authorization: Bearer <token>"
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new AppError('Not authorized, no token', 401);
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    // Covers tampered, malformed and expired tokens
    throw new AppError('Not authorized, invalid or expired token', 401);
  }

  // Load the user fresh from the database on every request,
  // so deleted users or role changes take effect immediately
  const user = await User.findById(decoded.id);
  if (!user) {
    throw new AppError('User no longer exists', 401);
  }

  req.user = user;
  next();
}

// Allows only the listed roles, e.g. authorize('admin') or authorize('agent', 'admin')
// Must run after protect, because it reads req.user
function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new AppError('You do not have permission to perform this action', 403);
    }
    next();
  };
}

module.exports = { protect, authorize };
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

// Creates a signed token that contains only the user's id
function signToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    algorithm: 'HS256',
  });
}

// POST /api/auth/register
async function register(req, res) {
  const { name, email, password } = req.body || {};

  // role is deliberately not taken from the request:
  // public sign-ups are always customers
  const user = await User.create({ name, email, password, role: 'customer' });

  res.status(201).json({
    success: true,
    data: { token: signToken(user._id), user },
  });
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.body || {};

  // password has select: false, so ask for it explicitly here
  const user = await User.findOne({ email }).select('+password');

  // Same message for "no such user" and "wrong password",
  // so the response doesn't reveal which emails are registered
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }

  res.json({
    success: true,
    data: { token: signToken(user._id), user },
  });
}

// GET /api/auth/me  (protect has already put the user on req.user)
function me(req, res) {
  res.json({ success: true, data: { user: req.user } });
}

module.exports = { register, login, me };
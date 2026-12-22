const User = require('../models/User');

// GET /api/users/agents  (admin) - list agents for the "assign to" dropdown
async function listAgents(req, res) {
  const agents = await User.find({ role: 'agent' })
    .select('name email createdAt')
    .sort({ name: 1 });

  res.json({ success: true, data: { agents } });
}

// POST /api/users/agents  (admin) - create a new agent account
async function createAgent(req, res) {
  const { name, email, password } = req.body || {};

  // Role is fixed here, never taken from the request
  const agent = await User.create({ name, email, password, role: 'agent' });

  res.status(201).json({ success: true, data: { agent } });
}

module.exports = { listAgents, createAgent };
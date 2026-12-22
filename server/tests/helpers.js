const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');

// Create a user directly in the test database (any role), then log in
// through the real API to get a token. Returns { id, token }.
async function createUserWithToken(role, email) {
  const password = 'secret123';
  await User.create({ name: `Test ${role}`, email, password, role });

  const res = await request(app).post('/api/auth/login').send({ email, password });
  return { id: res.body.data.user._id, token: res.body.data.token };
}

module.exports = { createUserWithToken };
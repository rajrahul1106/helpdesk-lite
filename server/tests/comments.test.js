const request = require('supertest');
const db = require('./setup'); // load first: sets the test JWT secret
const app = require('../src/app');
const User = require('../src/models/User');
const { Ticket } = require('../src/models/Ticket');
const Comment = require('../src/models/Comment');
const { createUserWithToken } = require('./helpers');

const api = request(app);
const auth = (token) => ({ Authorization: `Bearer ${token}` });

let admin, agent, agent2, customer, other, ticketId;

beforeAll(async () => {
  await db.connect();
  await User.init();
  admin = await createUserWithToken('admin', 'admin@test.com');
  agent = await createUserWithToken('agent', 'agent@test.com');
  agent2 = await createUserWithToken('agent', 'agent2@test.com');
  customer = await createUserWithToken('customer', 'customer@test.com');
  other = await createUserWithToken('customer', 'other@test.com');
}, 120000);

// A fresh open ticket, created by customer and assigned to agent, for every test
beforeEach(async () => {
  const ticket = await Ticket.create({
    title: 'Password reset email missing',
    description: 'No reset email arrived after requesting one.',
    category: 'Account',
    createdBy: customer.id,
    assignedTo: agent.id,
  });
  ticketId = ticket._id.toString();
});

afterEach(async () => {
  await Comment.deleteMany({});
  await Ticket.deleteMany({});
});

afterAll(async () => {
  await db.close();
});

const post = (token, text, id = ticketId) =>
  api.post(`/api/tickets/${id}/comments`).set(auth(token)).send({ text });
const list = (token, id = ticketId) =>
  api.get(`/api/tickets/${id}/comments`).set(auth(token));

describe('Ticket comments', () => {
  test('customer, assigned agent and admin can comment; thread is oldest first', async () => {
    for (const [user, text] of [[customer, 'First'], [agent, 'Second'], [admin, 'Third']]) {
      const res = await post(user.token, text);
      expect(res.status).toBe(201);
    }

    const res = await list(customer.token);
    expect(res.status).toBe(200);
    expect(res.body.data.count).toBe(3);
    expect(res.body.data.comments.map((c) => c.text)).toEqual(['First', 'Second', 'Third']);
    expect(res.body.data.comments.map((c) => c.author.role)).toEqual(['customer', 'agent', 'admin']);
  });

  test('comment authors expose only id, name and role', async () => {
    await post(customer.token, 'Hello');
    const res = await list(customer.token);

    expect(Object.keys(res.body.data.comments[0].author).sort()).toEqual(['_id', 'name', 'role']);
  });

  test('users who cannot see the ticket get 404 for reading and writing', async () => {
    for (const user of [other, agent2]) {
      expect((await post(user.token, 'Should not work')).status).toBe(404);
      expect((await list(user.token)).status).toBe(404);
    }
  });

  test('rejects empty, too long and non-string text', async () => {
    expect((await post(customer.token, '   ')).status).toBe(400);
    expect((await post(customer.token, 'a'.repeat(501))).status).toBe(400);
    expect((await post(customer.token, { $ne: null })).status).toBe(400);
  });

  test('closed tickets can be read but not commented on', async () => {
    await post(customer.token, 'Before closing');
    await Ticket.updateOne({ _id: ticketId }, { status: 'Closed' });

    const blocked = await post(customer.token, 'After closing');
    expect(blocked.status).toBe(400);
    expect(blocked.body.message).toBe('Cannot comment on a closed ticket');

    const res = await list(customer.token);
    expect(res.status).toBe(200);
    expect(res.body.data.count).toBe(1);
  });

  test('requires a token', async () => {
    const res = await api.get(`/api/tickets/${ticketId}/comments`);
    expect(res.status).toBe(401);
  });
});
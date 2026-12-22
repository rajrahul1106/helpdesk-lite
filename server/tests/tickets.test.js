const request = require('supertest');
const db = require('./setup'); // load first: sets the test JWT secret
const app = require('../src/app');
const User = require('../src/models/User');
const { Ticket } = require('../src/models/Ticket');
const { createUserWithToken } = require('./helpers');

const api = request(app);
const auth = (token) => ({ Authorization: `Bearer ${token}` });

let admin, agent, agent2, customer, other;

const validTicket = {
  title: 'Cannot log in',
  description: 'Login button does nothing on Safari.',
  category: 'Bug',
};

// Users are created once for the whole file; tickets are wiped after each test
beforeAll(async () => {
  await db.connect();
  await User.init();
  admin = await createUserWithToken('admin', 'admin@test.com');
  agent = await createUserWithToken('agent', 'agent@test.com');
  agent2 = await createUserWithToken('agent', 'agent2@test.com');
  customer = await createUserWithToken('customer', 'customer@test.com');
  other = await createUserWithToken('customer', 'other@test.com');
}, 120000);

afterEach(async () => {
  await Ticket.deleteMany({});
});

afterAll(async () => {
  await db.close();
});

// --- helpers for this file ---
async function createTicket(token = customer.token, data = validTicket) {
  const res = await api.post('/api/tickets').set(auth(token)).send(data);
  return res.body.data.ticket;
}

function assign(ticketId, agentId = agent.id, token = admin.token) {
  return api.patch(`/api/tickets/${ticketId}/assign`).set(auth(token)).send({ agentId });
}

function setStatus(ticketId, status, token = agent.token) {
  return api.patch(`/api/tickets/${ticketId}/status`).set(auth(token)).send({ status });
}

function setPriority(ticketId, priority, token = agent.token) {
  return api.patch(`/api/tickets/${ticketId}/priority`).set(auth(token)).send({ priority });
}

describe('POST /api/tickets', () => {
  test('customer creates a ticket; status, assignedTo and createdBy in the body are ignored', async () => {
    const res = await api
      .post('/api/tickets')
      .set(auth(customer.token))
      .send({ ...validTicket, status: 'Closed', assignedTo: agent.id, createdBy: other.id });

    expect(res.status).toBe(201);
    expect(res.body.data.ticket).toMatchObject({
      title: 'Cannot log in',
      status: 'Open',
      priority: 'Medium',
      assignedTo: null,
    });
    expect(res.body.data.ticket.createdBy._id).toBe(customer.id);
  });

  test('admins and agents cannot create tickets', async () => {
    for (const user of [admin, agent]) {
      const res = await api.post('/api/tickets').set(auth(user.token)).send(validTicket);
      expect(res.status).toBe(403);
    }
  });

  test('returns 400 for invalid fields', async () => {
    const res = await api
      .post('/api/tickets')
      .set(auth(customer.token))
      .send({ title: 'Hi', description: 'short', category: 'Hardware' });

    expect(res.status).toBe(400);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toEqual(expect.arrayContaining(['title', 'description', 'category']));
  });
});

describe('GET /api/tickets', () => {
  test('each role sees only the tickets it is allowed to see', async () => {
    const mine = await createTicket(customer.token);
    await createTicket(other.token);
    await assign(mine._id, agent.id);

    const counts = {};
    for (const [name, user] of Object.entries({ admin, agent, agent2, customer, other })) {
      const res = await api.get('/api/tickets').set(auth(user.token));
      counts[name] = res.body.data.count;
    }

    expect(counts).toEqual({ admin: 2, agent: 1, agent2: 0, customer: 1, other: 1 });
  });

  test('filters by priority and rejects unknown filter values', async () => {
    await createTicket(customer.token, { ...validTicket, priority: 'High' });
    await createTicket(customer.token);

    const high = await api.get('/api/tickets?priority=High').set(auth(customer.token));
    expect(high.body.data.count).toBe(1);

    const bad = await api.get('/api/tickets?status=Done').set(auth(customer.token));
    expect(bad.status).toBe(400);
  });
});

describe('GET /api/tickets/:id', () => {
  test('owner and admin can open a ticket; others get 404', async () => {
    const ticket = await createTicket();
    const url = `/api/tickets/${ticket._id}`;

    expect((await api.get(url).set(auth(customer.token))).status).toBe(200);
    expect((await api.get(url).set(auth(admin.token))).status).toBe(200);
    expect((await api.get(url).set(auth(other.token))).status).toBe(404);
    expect((await api.get(url).set(auth(agent.token))).status).toBe(404);
  });

  test('returns 400 for an invalid id', async () => {
    const res = await api.get('/api/tickets/abc').set(auth(admin.token));
    expect(res.status).toBe(400);
  });
});

describe('PATCH /api/tickets/:id/assign', () => {
  test('admin assigns a ticket to an agent', async () => {
    const ticket = await createTicket();
    const res = await assign(ticket._id);

    expect(res.status).toBe(200);
    expect(res.body.data.ticket.assignedTo._id).toBe(agent.id);
  });

  test('agents cannot assign tickets', async () => {
    const ticket = await createTicket();
    const res = await assign(ticket._id, agent.id, agent.token);
    expect(res.status).toBe(403);
  });

  test('only agents can be assignees', async () => {
    const ticket = await createTicket();
    const res = await assign(ticket._id, customer.id);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Tickets can only be assigned to an existing agent');
  });
});

describe('PATCH /api/tickets/:id/status', () => {
  test('customers cannot change status, even on their own ticket', async () => {
    const ticket = await createTicket();
    await assign(ticket._id);

    const res = await setStatus(ticket._id, 'In Progress', customer.token);
    expect(res.status).toBe(403);
  });

  test('a ticket must be assigned before its status can change', async () => {
    const ticket = await createTicket();
    const res = await setStatus(ticket._id, 'In Progress', admin.token);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Ticket must be assigned before its status can change');
  });

  test('an agent cannot change a ticket assigned to another agent', async () => {
    const ticket = await createTicket();
    await assign(ticket._id, agent.id);

    const res = await setStatus(ticket._id, 'In Progress', agent2.token);
    expect(res.status).toBe(404);
  });

  test('moves forward one step at a time and records resolvedAt', async () => {
    const ticket = await createTicket();
    await assign(ticket._id);

    let res = await setStatus(ticket._id, 'In Progress');
    expect(res.status).toBe(200);
    expect(res.body.data.ticket.resolvedAt).toBeNull();

    res = await setStatus(ticket._id, 'Resolved');
    expect(res.status).toBe(200);
    const resolvedAt = res.body.data.ticket.resolvedAt;
    expect(resolvedAt).not.toBeNull();

    res = await setStatus(ticket._id, 'Closed');
    expect(res.status).toBe(200);
    expect(res.body.data.ticket.resolvedAt).toBe(resolvedAt); // kept on Closed
  });

  test('rejects skipping a step and going backwards', async () => {
    const ticket = await createTicket();
    await assign(ticket._id);

    const skip = await setStatus(ticket._id, 'Resolved');
    expect(skip.status).toBe(400);
    expect(skip.body.message).toBe('Cannot change status from Open to Resolved');

    await setStatus(ticket._id, 'In Progress');
    const back = await setStatus(ticket._id, 'Open');
    expect(back.status).toBe(400);
    expect(back.body.message).toBe('Cannot change status from In Progress to Open');
  });

  test('Closed is final: no status, priority or assignment changes', async () => {
    const ticket = await createTicket();
    await assign(ticket._id);
    for (const status of ['In Progress', 'Resolved', 'Closed']) {
      await setStatus(ticket._id, status);
    }

    expect((await setStatus(ticket._id, 'Open')).status).toBe(400);
    expect((await setPriority(ticket._id, 'Low', admin.token)).status).toBe(400);
    expect((await assign(ticket._id, agent2.id)).status).toBe(400);
  });
});

describe('PATCH /api/tickets/:id/priority', () => {
  test('assigned agent can change priority', async () => {
    const ticket = await createTicket();
    await assign(ticket._id);

    const res = await setPriority(ticket._id, 'Urgent');
    expect(res.status).toBe(200);
    expect(res.body.data.ticket.priority).toBe('Urgent');
  });

  test('customers cannot change priority', async () => {
    const ticket = await createTicket();
    const res = await setPriority(ticket._id, 'Urgent', customer.token);
    expect(res.status).toBe(403);
  });
});
const mongoose = require('mongoose');
const request = require('supertest');
const db = require('./setup'); // load first: sets the test JWT secret
const app = require('../src/app');
const User = require('../src/models/User');
const { Ticket } = require('../src/models/Ticket');
const { createUserWithToken } = require('./helpers');

const api = request(app);
const auth = (token) => ({ Authorization: `Bearer ${token}` });

let admin, agent, agent2, customer;

beforeAll(async () => {
  await db.connect();
  await User.init();
  admin = await createUserWithToken('admin', 'admin@test.com');
  agent = await createUserWithToken('agent', 'agent@test.com');
  agent2 = await createUserWithToken('agent', 'agent2@test.com');
  customer = await createUserWithToken('customer', 'customer@test.com');
}, 120000);

afterEach(async () => {
  await Ticket.deleteMany({});
});

afterAll(async () => {
  await db.close();
});

// --- Fixture with controlled times ---
const HOUR = 60 * 60 * 1000;
const T0 = new Date('2026-01-01T00:00:00Z');
const at = (hours) => new Date(T0.getTime() + hours * HOUR);
const oid = (id) => new mongoose.Types.ObjectId(id);

function fixtureTicket(overrides) {
  return {
    title: 'Fixture ticket',
    description: 'Ticket used for dashboard tests.',
    category: 'Other',
    priority: 'Medium',
    status: 'Open',
    createdBy: oid(customer.id),
    assignedTo: null,
    resolvedAt: null,
    createdAt: T0,
    updatedAt: T0,
    ...overrides,
  };
}

// Inserted through the raw MongoDB driver so Mongoose can't overwrite
// createdAt (timestamps) or resolvedAt (pre-save hook) with "now".
async function seedFixture() {
  await Ticket.collection.insertMany([
    fixtureTicket({ status: 'Closed', priority: 'Urgent', assignedTo: oid(agent.id), resolvedAt: at(1.5) }),
    fixtureTicket({ status: 'Resolved', priority: 'High', assignedTo: oid(agent.id), resolvedAt: at(2) }),
    fixtureTicket({ status: 'Resolved', priority: 'Medium', assignedTo: oid(agent2.id), resolvedAt: at(9) }),
    fixtureTicket({ status: 'In Progress', priority: 'Urgent', assignedTo: oid(agent2.id) }),
    fixtureTicket({ status: 'Open', priority: 'Urgent' }),
    fixtureTicket({ status: 'Open', priority: 'Low' }),
  ]);
}

const getStats = (token = admin.token) => api.get('/api/dashboard/stats').set(auth(token));

describe('GET /api/dashboard/stats', () => {
  test('returns zero-filled counts and a null average when there are no tickets', async () => {
    const res = await getStats();

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      totalTickets: 0,
      byStatus: { Open: 0, 'In Progress': 0, Resolved: 0, Closed: 0 },
      byPriority: { Low: 0, Medium: 0, High: 0, Urgent: 0 },
      unassigned: 0,
      openUrgent: 0,
      avgResolutionHours: null,
      resolvedPerAgent: [],
    });
  });

  test('computes every metric correctly from a known fixture', async () => {
    await seedFixture();
    const res = await getStats();

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      totalTickets: 6,
      byStatus: { Open: 2, 'In Progress': 1, Resolved: 2, Closed: 1 },
      byPriority: { Low: 1, Medium: 1, High: 1, Urgent: 3 },
      unassigned: 2,      // the two Open tickets with no agent
      openUrgent: 2,      // In Progress + Open Urgent; the Closed Urgent one is excluded
      // (1.5 + 2 + 9) / 3 = 4.1666... → 4.2
      // A sum would give 12.5 and a median 2, so this checks it is a true average
      avgResolutionHours: 4.2,
      resolvedPerAgent: [
        { agentId: agent.id, name: 'Test agent', resolved: 2 },
        { agentId: agent2.id, name: 'Test agent', resolved: 1 },
      ],
    });
  });

  test('never exposes password fields', async () => {
    await seedFixture();
    const res = await getStats();

    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
  });

  test('only admins can view stats', async () => {
    expect((await getStats(agent.token)).status).toBe(403);
    expect((await getStats(customer.token)).status).toBe(403);
    expect((await api.get('/api/dashboard/stats')).status).toBe(401);
  });
});
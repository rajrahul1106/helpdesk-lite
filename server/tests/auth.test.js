const request = require('supertest');
const jwt = require('jsonwebtoken');
const db = require('./setup'); // load first: sets the test JWT secret
const app = require('../src/app');
const User = require('../src/models/User');

const api = request(app);
const validUser = { name: 'Test User', email: 'test@example.com', password: 'secret123' };

beforeAll(async () => {
  await db.connect();
  await User.init(); // build the unique email index before the duplicate test
}, 120000); // first run downloads MongoDB, which can take a while

afterEach(async () => {
  await db.clear(); // every test starts with an empty database
});

afterAll(async () => {
  await db.close();
});

describe('POST /api/auth/register', () => {
  test('creates a customer and returns a token without the password', async () => {
    const res = await api.post('/api/auth/register').send(validUser);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({
      name: 'Test User',
      email: 'test@example.com',
      role: 'customer',
    });
    expect(res.body.data.user.password).toBeUndefined();
  });

  test('ignores a role sent in the request body', async () => {
    const res = await api.post('/api/auth/register').send({ ...validUser, role: 'admin' });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('customer');
  });

  test('stores the password as a bcrypt hash', async () => {
    await api.post('/api/auth/register').send(validUser);
    const saved = await User.findOne({ email: validUser.email }).select('+password');

    expect(saved.password).not.toBe(validUser.password);
    expect(saved.password.startsWith('$2b$10$')).toBe(true);
  });

  test('trims and lowercases the email', async () => {
    const res = await api
      .post('/api/auth/register')
      .send({ ...validUser, email: '  Test@Example.COM ' });

    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe('test@example.com');
  });

  test('rejects a duplicate email with 409', async () => {
    await api.post('/api/auth/register').send(validUser);
    const res = await api.post('/api/auth/register').send(validUser);

    expect(res.status).toBe(409);
    expect(res.body.message).toBe('email already exists');
  });

  test('returns 400 with an error for each invalid field', async () => {
    const res = await api
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: '123' });

    expect(res.status).toBe(400);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await api.post('/api/auth/register').send(validUser);
  });

  test('returns a token for correct credentials', async () => {
    const res = await api
      .post('/api/auth/login')
      .send({ email: validUser.email, password: validUser.password });

    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user.password).toBeUndefined();
  });

  test('returns 401 with a generic message for a wrong password', async () => {
    const res = await api
      .post('/api/auth/login')
      .send({ email: validUser.email, password: 'wrongpass1' });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password');
  });

  test('returns the same 401 message for an unknown email', async () => {
    const res = await api
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: validUser.password });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password');
  });

  test('blocks NoSQL injection in the email field', async () => {
    const res = await api
      .post('/api/auth/login')
      .send({ email: { $ne: null }, password: validUser.password });

    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe('email');
  });
});

describe('GET /api/auth/me', () => {
  test('returns the logged-in user for a valid token', async () => {
    const reg = await api.post('/api/auth/register').send(validUser);
    const token = reg.body.data.token;

    const res = await api.get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(validUser.email);
  });

  test('returns 401 without a token', async () => {
    const res = await api.get('/api/auth/me');

    expect(res.status).toBe(401);
  });

  test('returns 401 for a token signed with a different secret', async () => {
    const reg = await api.post('/api/auth/register').send(validUser);
    const fake = jwt.sign({ id: reg.body.data.user._id }, 'not-the-real-secret');

    const res = await api.get('/api/auth/me').set('Authorization', `Bearer ${fake}`);

    expect(res.status).toBe(401);
  });

  test('returns 401 for an expired token', async () => {
    const reg = await api.post('/api/auth/register').send(validUser);
    const expired = jwt.sign(
      { id: reg.body.data.user._id, exp: Math.floor(Date.now() / 1000) - 10 },
      process.env.JWT_SECRET
    );

    const res = await api.get('/api/auth/me').set('Authorization', `Bearer ${expired}`);

    expect(res.status).toBe(401);
  });
});
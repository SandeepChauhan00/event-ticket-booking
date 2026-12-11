const request = require('supertest');
const { createApp } = require('../src/app');
const { createDb } = require('../src/db');

describe('POST /api/auth/register', () => {
  let app, db;
  beforeEach(() => { db = createDb(':memory:'); app = createApp(db); });
  afterEach(() => db.close());

  test('registers a new user and never returns the password', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Sandeep Kumar', email: 'sandeep@test.com', password: 'secret123' });
    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('sandeep@test.com');
    expect(res.body.user.role).toBe('user');
    expect(JSON.stringify(res.body)).not.toContain('secret123');
    const row = db.prepare('SELECT password_hash FROM users WHERE email = ?').get('sandeep@test.com');
    expect(row.password_hash).not.toBe('secret123');
    expect(row.password_hash.startsWith('$2')).toBe(true); // bcrypt hash
  });

  test('rejects duplicate email with 409', async () => {
    const body = { name: 'A', email: 'a@test.com', password: 'secret123' };
    await request(app).post('/api/auth/register').send(body);
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(409);
  });

  test('rejects invalid input with 400', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: '', email: 'not-an-email', password: '123' });
    expect(res.status).toBe(400);
  });
});

const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../src/app');
const { createDb } = require('../src/db');

describe('login + admin event creation', () => {
  let app, db;
  const future = new Date(Date.now() + 7*24*3600*1000).toISOString();
  const eventBody = { code: 'CONCERT-001', name: 'Live Concert', venue: 'Meerut Arena', category: 'concert', start_time: future, ticket_price: 19999, seats_available: 100 };
  beforeEach(async () => {
    db = createDb(':memory:'); app = createApp(db);
    const hash = await bcrypt.hash('admin123', 10);
    db.prepare("INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'admin')").run('Admin','admin@test.com',hash);
    await request(app).post('/api/auth/register').send({ name:'User', email:'user@test.com', password:'secret123' });
  });
  afterEach(() => db.close());
  const login = async (email,password) => (await request(app).post('/api/auth/login').send({email,password})).body.token;

  test('public registration with role field returns 400 and creates no account', async () => {
    const res = await request(app).post('/api/auth/register').send({ name:'Evil', email:'evil@test.com', password:'secret123', role:'admin' });
    expect(res.status).toBe(400);
    expect(db.prepare('SELECT * FROM users WHERE email=?').get('evil@test.com')).toBeUndefined();
  });

  test('login returns JWT, wrong password is 401, email is case-insensitive', async () => {
    const ok = await request(app).post('/api/auth/login').send({ email:'USER@test.com', password:'secret123' });
    expect(ok.status).toBe(200); expect(ok.body.token).toBeTruthy();
    const bad = await request(app).post('/api/auth/login').send({ email:'user@test.com', password:'wrong123' });
    expect(bad.status).toBe(401);
  });

  test('POST /api/events: anonymous 401, user 403, seeded admin 201', async () => {
    expect((await request(app).post('/api/events').send(eventBody)).status).toBe(401);
    const userToken = await login('user@test.com','secret123');
    expect((await request(app).post('/api/events').set('Authorization',`Bearer ${userToken}`).send(eventBody)).status).toBe(403);
    const adminToken = await login('admin@test.com','admin123');
    const res = await request(app).post('/api/events').set('Authorization',`Bearer ${adminToken}`).send(eventBody);
    expect(res.status).toBe(201);
    expect(res.body.event.code).toBe('CONCERT-001');
    expect(res.body.event.ticket_price).toBe(19999);
  });

  test('duplicate event code is 409', async () => {
    const adminToken = await login('admin@test.com','admin123');
    await request(app).post('/api/events').set('Authorization',`Bearer ${adminToken}`).send(eventBody);
    const res = await request(app).post('/api/events').set('Authorization',`Bearer ${adminToken}`).send(eventBody);
    expect(res.status).toBe(409);
  });
});

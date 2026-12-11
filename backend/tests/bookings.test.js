const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../src/app');
const { createDb } = require('../src/db');

describe('bookings', () => {
  let app, db, adminToken, userToken, user2Token;
  const future = new Date(Date.now()+7*24*3600*1000).toISOString();
  const past = new Date(Date.now()-3600*1000).toISOString();
  const mkEvent = async (code,seats,price=19999,start=future) =>
    (await request(app).post('/api/events').set('Authorization',`Bearer ${adminToken}`)
      .send({code,name:code,venue:'Arena',category:'concert',start_time:start,ticket_price:price,seats_available:seats})).body.event;
  const book = (id,tickets,token=userToken) => request(app).post(`/api/events/${id}/book`).set('Authorization',`Bearer ${token}`).send({tickets});
  beforeEach(async () => {
    db = createDb(':memory:'); app = createApp(db);
    const hash = await bcrypt.hash('admin123',10);
    db.prepare("INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'admin')").run('Admin','admin@test.com',hash);
    for (const e of ['user@test.com','user2@test.com'])
      await request(app).post('/api/auth/register').send({name:'U',email:e,password:'secret123'});
    const login = async (email,password) => (await request(app).post('/api/auth/login').send({email,password})).body.token;
    adminToken = await login('admin@test.com','admin123');
    userToken = await login('user@test.com','secret123');
    user2Token = await login('user2@test.com','secret123');
  });
  afterEach(()=>db.close());

  test('booking A last seat does not affect B; second user cannot oversell', async () => {
    const a = await mkEvent('A-001',1); const b = await mkEvent('B-001',4);
    const res = await book(a.id,1);
    expect(res.status).toBe(201);
    expect(res.body.booking.total_price).toBe(19999);
    expect(res.body.booking.status).toBe('confirmed');
    expect(db.prepare('SELECT seats_available FROM events WHERE id=?').get(a.id).seats_available).toBe(0);
    expect(db.prepare('SELECT seats_available FROM events WHERE id=?').get(b.id).seats_available).toBe(4);
    const second = await book(a.id,1,user2Token);
    expect(second.status).toBe(409);
    expect(db.prepare("SELECT COUNT(*) c FROM bookings WHERE status='confirmed'").get().c).toBe(1);
  });

  test('parallel bookings: exactly seats succeed, never negative', async () => {
    const e = await mkEvent('PAR-001',5);
    const results = await Promise.all(Array.from({length:20},()=>book(e.id,1)));
    expect(results.filter(r=>r.status===201)).toHaveLength(5);
    expect(results.filter(r=>r.status===409)).toHaveLength(15);
    expect(db.prepare('SELECT seats_available FROM events WHERE id=?').get(e.id).seats_available).toBe(0);
  });

  test('invalid ticket counts rejected, seats unchanged; insufficient seats message accurate', async () => {
    const e = await mkEvent('INV-001',2);
    for (const tickets of [0,-1,1.5,'2',null]) expect((await book(e.id,tickets)).status).toBe(400);
    const tooMany = await book(e.id,3);
    expect(tooMany.status).toBe(409);
    expect(tooMany.body.error.message).toMatch(/only 2 seats/i);
    expect(db.prepare('SELECT seats_available FROM events WHERE id=?').get(e.id).seats_available).toBe(2);
  });

  test('past event cannot be booked; unknown event 404; anonymous 401', async () => {
    const e = await mkEvent('PAST-001',10,1000,past);
    expect((await book(e.id,1)).status).toBe(409);
    expect((await book(99999,1)).status).toBe(404);
    expect((await request(app).post(`/api/events/${e.id}/book`).send({tickets:1})).status).toBe(401);
  });

  test('my bookings, price snapshot survives admin price edit', async () => {
    const e = await mkEvent('SNAP-001',10,10000);
    await book(e.id,2);
    const upd = await request(app).put(`/api/events/${e.id}`).set('Authorization',`Bearer ${adminToken}`)
      .send({...e,ticket_price:99999});
    expect(upd.status).toBe(200);
    expect(upd.body.event.ticket_price).toBe(99999);
    const mine = await request(app).get('/api/bookings/me').set('Authorization',`Bearer ${userToken}`);
    expect(mine.status).toBe(200);
    expect(mine.body.bookings).toHaveLength(1);
    expect(mine.body.bookings[0].total_price).toBe(20000);
    const other = await request(app).get('/api/bookings/me').set('Authorization',`Bearer ${user2Token}`);
    expect(other.body.bookings).toHaveLength(0);
  });

  test('cancel: owner only, seats returned exactly once, double cancel rejected', async () => {
    const e = await mkEvent('CAN-001',3);
    const booking = (await book(e.id,2)).body.booking;
    expect(db.prepare('SELECT seats_available FROM events WHERE id=?').get(e.id).seats_available).toBe(1);
    expect((await request(app).post(`/api/bookings/${booking.id}/cancel`).set('Authorization',`Bearer ${user2Token}`)).status).toBe(403);
    const ok = await request(app).post(`/api/bookings/${booking.id}/cancel`).set('Authorization',`Bearer ${userToken}`);
    expect(ok.status).toBe(200); expect(ok.body.booking.status).toBe('cancelled');
    expect(db.prepare('SELECT seats_available FROM events WHERE id=?').get(e.id).seats_available).toBe(3);
    expect((await request(app).post(`/api/bookings/${booking.id}/cancel`).set('Authorization',`Bearer ${userToken}`)).status).toBe(409);
    expect(db.prepare('SELECT seats_available FROM events WHERE id=?').get(e.id).seats_available).toBe(3);
  });

  test('cancel after event start rejected, seats unchanged', async () => {
    const e = await mkEvent('LATE-001',5);
    const booking = (await book(e.id,1)).body.booking;
    db.prepare('UPDATE events SET start_time=? WHERE id=?').run(past,e.id);
    expect((await request(app).post(`/api/bookings/${booking.id}/cancel`).set('Authorization',`Bearer ${userToken}`)).status).toBe(409);
    expect(db.prepare('SELECT seats_available FROM events WHERE id=?').get(e.id).seats_available).toBe(4);
  });
});

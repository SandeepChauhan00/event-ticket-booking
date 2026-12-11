const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../src/app');
const { createDb } = require('../src/db');

describe('events list/search/update/delete/add-seats', () => {
  let app, db, adminToken, userToken;
  const day = 24*3600*1000;
  const at = (d) => new Date(Date.now()+d*day).toISOString();
  const mk = (code,name,venue,category,price,seats,d) => ({code,name,venue,category,start_time:at(d),ticket_price:price,seats_available:seats});
  beforeEach(async () => {
    db = createDb(':memory:'); app = createApp(db);
    const hash = await bcrypt.hash('admin123',10);
    db.prepare("INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'admin')").run('Admin','admin@test.com',hash);
    await request(app).post('/api/auth/register').send({name:'U',email:'user@test.com',password:'secret123'});
    adminToken = (await request(app).post('/api/auth/login').send({email:'admin@test.com',password:'admin123'})).body.token;
    userToken = (await request(app).post('/api/auth/login').send({email:'user@test.com',password:'secret123'})).body.token;
    const post = (b) => request(app).post('/api/events').set('Authorization',`Bearer ${adminToken}`).send(b);
    await post(mk('JAZZ-DEL','Jazz Night','Delhi Arena','concert',50000,50,5));
    await post(mk('JAZZ-MUM','Jazz Night','Mumbai Hall','concert',60000,50,3));
    await post(mk('COM-DEL','Comedy Night','Delhi Arena','theatre',0,20,4));
    await post(mk('OLD-001','Old Show','Delhi Arena','concert',10000,10,-1));
  });
  afterEach(()=>db.close());
  const get = (url,t=userToken) => request(app).get(url).set('Authorization',`Bearer ${t}`);

  test('search name+jazz AND venue+delhi returns only Delhi jazz (case-insensitive)', async () => {
    const res = await get('/api/events/search?name=jazz&venue=delhi');
    expect(res.status).toBe(200);
    expect(res.body.events.map(e=>e.code)).toEqual(['JAZZ-DEL']);
  });
  test('list requires login, upcoming only, soonest first', async () => {
    expect((await request(app).get('/api/events')).status).toBe(401);
    const res = await get('/api/events');
    expect(res.body.events.map(e=>e.code)).toEqual(['JAZZ-MUM','COM-DEL','JAZZ-DEL']);
  });
  test('category exact, price range inclusive incl 0, no match 200 [], inverted 400', async () => {
    expect((await get('/api/events/search?category=concert')).body.events).toHaveLength(2);
    expect((await get('/api/events/search?min_price=0&max_price=0')).body.events.map(e=>e.code)).toEqual(['COM-DEL']);
    const none = await get('/api/events/search?name=zzz'); expect(none.status).toBe(200); expect(none.body.events).toEqual([]);
    expect((await get('/api/events/search?min_price=500&max_price=100')).status).toBe(400);
    expect((await get(`/api/events/search?from=${at(6)}&to=${at(2)}`)).status).toBe(400);
  });
  test('date range single bound works', async () => {
    const res = await get(`/api/events/search?from=${at(4.5)}`);
    expect(res.body.events.map(e=>e.code)).toEqual(['JAZZ-DEL']);
  });
  test('update keeps own code, rejects other code 409 preserving original, cannot restore seats', async () => {
    const list = (await get('/api/events')).body.events;
    const jazz = list.find(e=>e.code==='JAZZ-DEL');
    db.prepare('UPDATE events SET seats_available=7 WHERE id=?').run(jazz.id); // simulate bookings
    const ok = await request(app).put(`/api/events/${jazz.id}`).set('Authorization',`Bearer ${adminToken}`)
      .send({...jazz, name:'Jazz Night Live', seats_available:50});
    expect(ok.status).toBe(200); expect(ok.body.event.name).toBe('Jazz Night Live');
    expect(ok.body.event.seats_available).toBe(7);
    const bad = await request(app).put(`/api/events/${jazz.id}`).set('Authorization',`Bearer ${adminToken}`)
      .send({...jazz, code:'JAZZ-MUM'});
    expect(bad.status).toBe(409);
    expect(db.prepare('SELECT code FROM events WHERE id=?').get(jazz.id).code).toBe('JAZZ-DEL');
    expect((await request(app).put(`/api/events/${jazz.id}`).set('Authorization',`Bearer ${userToken}`).send(jazz)).status).toBe(403);
  });
  test('delete: no bookings ok, with booking history 409; add-seats atomic positive whole only', async () => {
    const list = (await get('/api/events')).body.events;
    const com = list.find(e=>e.code==='COM-DEL');
    const user = db.prepare("SELECT id FROM users WHERE email='user@test.com'").get();
    db.prepare("INSERT INTO bookings (user_id,event_id,tickets,total_price,status) VALUES (?,?,1,0,'cancelled')").run(user.id, com.id);
    expect((await request(app).delete(`/api/events/${com.id}`).set('Authorization',`Bearer ${adminToken}`)).status).toBe(409);
    const mum = list.find(e=>e.code==='JAZZ-MUM');
    const added = await request(app).post(`/api/events/${mum.id}/add-seats`).set('Authorization',`Bearer ${adminToken}`).send({seats:10});
    expect(added.status).toBe(200); expect(added.body.event.seats_available).toBe(60);
    expect((await request(app).post(`/api/events/${mum.id}/add-seats`).set('Authorization',`Bearer ${adminToken}`).send({seats:-5})).status).toBe(400);
    expect((await request(app).post(`/api/events/${mum.id}/add-seats`).set('Authorization',`Bearer ${adminToken}`).send({seats:1.5})).status).toBe(400);
    expect((await request(app).delete(`/api/events/${mum.id}`).set('Authorization',`Bearer ${adminToken}`)).status).toBe(200);
  });
});

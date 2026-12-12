const request=require('supertest'); const {createApp}=require('../src/app'); const {createDb}=require('../src/db');
describe('validation robustness',()=>{
  let app,db,token;
  beforeEach(async()=>{ db=createDb(':memory:'); app=createApp(db);
    await request(app).post('/api/auth/register').send({name:'U',email:'u@test.com',password:'secret123'});
    token=(await request(app).post('/api/auth/login').send({email:'u@test.com',password:'secret123'})).body.token; });
  afterEach(()=>db.close());
  test('numeric name/password -> 400 not 500',async()=>{
    expect((await request(app).post('/api/auth/register').send({name:22,email:'two@example.com',password:'pass1234'})).status).toBe(400);
    expect((await request(app).post('/api/auth/register').send({name:'Two',email:'two@example.com',password:123456})).status).toBe(400);
  });
  test('repeated search params -> 400 not 500',async()=>{
    const r=await request(app).get('/api/events/search?name=a&name=b').set('Authorization',`Bearer ${token}`);
    expect(r.status).toBe(400); expect(r.body.error.code).toBe('VALIDATION_ERROR');
  });
  test('booking insert failure rolls back seats',async()=>{
    const hash=require('bcryptjs').hashSync('admin123',10);
    db.prepare("INSERT INTO users (name,email,password_hash,role) VALUES ('A','a@test.com',?,'admin')").run(hash);
    const at=(await request(app).post('/api/auth/login').send({email:'a@test.com',password:'admin123'})).body.token;
    const e=(await request(app).post('/api/events').set('Authorization',`Bearer ${at}`).send({code:'RB-1',name:'RB',venue:'V',category:'concert',start_time:new Date(Date.now()+86400000).toISOString(),ticket_price:1000,seats_available:5})).body.event;
    db.exec("CREATE TRIGGER fail_booking BEFORE INSERT ON bookings BEGIN SELECT RAISE(ABORT,'forced failure'); END;");
    const r=await request(app).post(`/api/events/${e.id}/book`).set('Authorization',`Bearer ${token}`).send({tickets:2});
    expect(r.status).toBe(500);
    expect(db.prepare('SELECT seats_available FROM events WHERE id=?').get(e.id).seats_available).toBe(5);
    expect(db.prepare('SELECT COUNT(*) c FROM bookings').get().c).toBe(0);
  });
});

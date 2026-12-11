const request = require('supertest');
const { createApp } = require('../src/app');
const { createDb } = require('../src/db');
describe('error format', () => {
  const app = createApp(createDb(':memory:'));
  test('unknown route uses standard error format', async () => {
    const r = await request(app).get('/api/nope');
    expect(r.status).toBe(404);
    expect(r.body).toEqual({ success:false, error:{ code:'NOT_FOUND', message:'Route not found.' } });
  });
  test('malformed JSON is a clean validation error', async () => {
    const r = await request(app).post('/api/auth/login').set('Content-Type','application/json').send('{bad');
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe('VALIDATION_ERROR');
    expect(r.body.error.message).not.toMatch(/position/);
  });
});

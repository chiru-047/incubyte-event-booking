import request from 'supertest';
import { createApp } from '../../src/app';

const app = createApp();
const FRONTEND = 'http://localhost:5173';

describe('CORS', () => {
  it('allows the configured frontend origin', async () => {
    const res = await request(app).get('/health').set('Origin', FRONTEND);

    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe(FRONTEND);
  });

  it('does not allow other origins', async () => {
    const res = await request(app).get('/health').set('Origin', 'http://evil.example');

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('answers preflight requests for authenticated JSON calls', async () => {
    const res = await request(app)
      .options('/api/events/some-id/book')
      .set('Origin', FRONTEND)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization,content-type');

    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe(FRONTEND);
    expect(res.headers['access-control-allow-methods']).toMatch(/POST/);
    expect(res.headers['access-control-allow-headers']).toMatch(/authorization/i);
    expect(res.headers['access-control-allow-headers']).toMatch(/content-type/i);
  });
});

import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/createApp.js';

describe('Health and global middleware API', () => {
  const app = createApp();

  it('GET /api/health returns service status and a valid ISO timestamp', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'Code Review Bot Companion API',
    });
    expect(Number.isNaN(Date.parse(response.body.timestamp as string))).toBe(false);
  });

  it('returns 404 JSON for unknown API routes', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'API endpoint not found.' });
  });

  it('returns 400 JSON when the request body contains malformed JSON', async () => {
    const response = await request(app)
      .post('/api/reviews/demo/criteria/security/chat')
      .set('Content-Type', 'application/json')
      .send('{ invalid-json');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'Malformed JSON in request body.' });
  });
});

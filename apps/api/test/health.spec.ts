import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

describe('API Health & 404', () => {
  beforeAll(() => {
    process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://citc_foundation:citc_foundation_dev_pw@localhost:5432/citc_foundation';
    process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test_session_secret_at_least_32_characters_long';
  });

  it('returns 404 JSON envelope on unknown /api/v1 route', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'API endpoint not found',
      },
    });
  });
});

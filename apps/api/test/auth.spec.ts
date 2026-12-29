import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import { createApp } from '../src/app.js';
import { disconnectPrisma, getPrisma } from '../src/db.js';

describe('Auth, CSRF, Lockout & RBAC', () => {
  const app = createApp();
  const suffix = Date.now();
  const superEmail = `super-${suffix}@citcfoundation.com`;
  const editorEmail = `editor-${suffix}@citcfoundation.com`;
  const authorEmail = `author-${suffix}@citcfoundation.com`;
  const password = 'TestPassword123!';

  beforeAll(async () => {
    const prisma = getPrisma();
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await prisma.user.createMany({
      data: [
        { email: superEmail, name: 'Super Test', passwordHash, role: 'SUPER_ADMIN', isActive: true },
        { email: editorEmail, name: 'Editor Test', passwordHash, role: 'EDITOR', isActive: true },
        { email: authorEmail, name: 'Author Test', passwordHash, role: 'AUTHOR', isActive: true },
      ],
    });
  });

  afterAll(async () => {
    const prisma = getPrisma();
    await prisma.user.deleteMany({
      where: { email: { in: [superEmail, editorEmail, authorEmail] } },
    });
    await disconnectPrisma();
  });

  it('logs in, enforces CSRF on writes, and allows SUPER_ADMIN to list users', async () => {
    const agent = request.agent(app);
    const loginRes = await agent.post('/api/v1/auth/login').send({ email: superEmail, password });
    expect(loginRes.status).toBe(200);
    const csrfToken = loginRes.body.data.csrfToken as string;
    expect(csrfToken).toBeTruthy();

    // Missing CSRF on POST -> 403
    const noCsrfRes = await agent
      .post('/api/v1/admin/users')
      .send({ email: `x-${suffix}@citcfoundation.com`, name: 'X', password, role: 'AUTHOR' });
    expect(noCsrfRes.status).toBe(403);
    expect(noCsrfRes.body.error.code).toBe('CSRF_INVALID');

    // Valid GET -> 200
    const listRes = await agent.get('/api/v1/admin/users');
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body.data)).toBe(true);

    // Logout invalidates session
    const logoutRes = await agent.post('/api/v1/auth/logout').set('X-CSRF-Token', csrfToken);
    expect(logoutRes.status).toBe(200);
    const meAfterLogout = await agent.get('/api/v1/auth/me');
    expect(meAfterLogout.status).toBe(401);
  });

  it('denies EDITOR and AUTHOR access to /api/v1/admin/users', async () => {
    for (const email of [editorEmail, authorEmail]) {
      const agent = request.agent(app);
      const loginRes = await agent.post('/api/v1/auth/login').send({ email, password });
      expect(loginRes.status).toBe(200);
      const res = await agent.get('/api/v1/admin/users');
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
  });

  it('locks account after 10 failed login attempts', async () => {
    const lockEmail = `lock-${suffix}@citcfoundation.com`;
    const prisma = getPrisma();
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await prisma.user.create({
      data: { email: lockEmail, name: 'Lock Test', passwordHash, role: 'AUTHOR', isActive: true },
    });

    try {
      for (let i = 0; i < 10; i++) {
        const res = await request(app)
          .post('/api/v1/auth/login')
          .send({ email: lockEmail, password: 'WrongPassword123!' });
        expect(res.status).toBe(401);
      }
      const lockedRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: lockEmail, password });
      expect(lockedRes.status).toBe(429);
      expect(lockedRes.body.error.code).toBe('ACCOUNT_LOCKED');
    } finally {
      await prisma.user.deleteMany({ where: { email: lockEmail } });
    }
  });
});

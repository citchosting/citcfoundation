import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import { createApp } from '../src/app.js';
import { disconnectPrisma, getPrisma } from '../src/db.js';

describe('Pages, Blocks, Concurrency & Redirects', () => {
  const app = createApp();
  const suffix = Date.now();
  const email = `pages-editor-${suffix}@citcfoundation.com`;
  const password = 'TestPassword123!';
  let agent: ReturnType<typeof request.agent>;
  let csrfToken = '';
  let pageId = '';

  beforeAll(async () => {
    const prisma = getPrisma();
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await prisma.user.create({
      data: { email, name: 'Pages Editor', passwordHash, role: 'EDITOR', isActive: true },
    });
    agent = request.agent(app);
    const loginRes = await agent.post('/api/v1/auth/login').send({ email, password });
    csrfToken = loginRes.body.data.csrfToken as string;
  });

  afterAll(async () => {
    const prisma = getPrisma();
    if (pageId) {
      await prisma.page.deleteMany({ where: { id: pageId } });
    }
    await prisma.redirect.deleteMany({ where: { fromPath: `/old-slug-${suffix}` } });
    await prisma.user.deleteMany({ where: { email } });
    await disconnectPrisma();
  });

  it('creates draft, sanitizes rich text, rejects stale version, publishes, and creates 301 redirect on slug change', async () => {
    const createRes = await agent
      .post('/api/v1/admin/pages')
      .set('X-CSRF-Token', csrfToken)
      .send({ title: 'Education Program', slug: `old-slug-${suffix}`, template: 'DEFAULT' });
    expect(createRes.status).toBe(201);
    pageId = createRes.body.data.id;
    const v1 = createRes.body.data.version as number;

    // Draft not visible publicly yet
    const pubBefore = await request(app).get(`/api/v1/public/pages?slug=old-slug-${suffix}`);
    expect(pubBefore.status).toBe(404);

    // Save draft with rich_text containing <script> (should be sanitized)
    const saveRes = await agent
      .patch(`/api/v1/admin/pages/${pageId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        version: v1,
        saveRevision: true,
        draftBlocks: [
          {
            id: 'blk1',
            type: 'rich_text',
            version: 1,
            hidden: false,
            settings: { background: 'white', spacing: 'normal', alignment: 'left' },
            data: { content: '<p>Hello</p><script>alert(1)</script>', maxWidth: 'narrow' },
          },
        ],
      });
    expect(saveRes.status).toBe(200);
    expect(saveRes.body.data.draftBlocks[0].data.content).toBe('<p>Hello</p>');
    const v2 = saveRes.body.data.version as number;

    // Stale version rejected with 409
    const staleRes = await agent
      .patch(`/api/v1/admin/pages/${pageId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ version: v1, title: 'Stale' });
    expect(staleRes.status).toBe(409);
    expect(staleRes.body.error.code).toBe('STALE_VERSION');

    // Publish
    const pubRes = await agent
      .post(`/api/v1/admin/pages/${pageId}/publish`)
      .set('X-CSRF-Token', csrfToken);
    expect(pubRes.status).toBe(200);
    const v3 = pubRes.body.data.version as number;

    // Publicly visible now
    const liveRes = await request(app).get(`/api/v1/public/pages?slug=old-slug-${suffix}`);
    expect(liveRes.status).toBe(200);
    expect(liveRes.body.data.page.blocks).toHaveLength(1);

    // Rename slug -> creates 301 redirect
    const renameRes = await agent
      .patch(`/api/v1/admin/pages/${pageId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ version: v3, slug: `new-slug-${suffix}` });
    expect(renameRes.status).toBe(200);
    expect(v2).toBeGreaterThan(v1);

    const redirRes = await request(app).get(`/api/v1/public/pages?slug=old-slug-${suffix}`);
    expect(redirRes.status).toBe(200);
    expect(redirRes.body.data.redirect.toPath).toBe(`/new-slug-${suffix}`);
  });
});

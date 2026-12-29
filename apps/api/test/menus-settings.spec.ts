import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import { createApp } from '../src/app.js';
import { disconnectPrisma, getPrisma } from '../src/db.js';

describe('Menus & Settings RBAC', () => {
  const app = createApp();
  const suffix = Date.now();
  const superEmail = `menu-super-${suffix}@citcfoundation.com`;
  const editorEmail = `menu-editor-${suffix}@citcfoundation.com`;
  const password = 'TestPassword123!';
  let superAgent: ReturnType<typeof request.agent>;
  let editorAgent: ReturnType<typeof request.agent>;
  let superCsrf = '';
  let editorCsrf = '';
  let pageId = '';

  beforeAll(async () => {
    const prisma = getPrisma();
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await prisma.user.createMany({
      data: [
        { email: superEmail, name: 'Menu Super', passwordHash, role: 'SUPER_ADMIN', isActive: true },
        { email: editorEmail, name: 'Menu Editor', passwordHash, role: 'EDITOR', isActive: true },
      ],
    });
    superAgent = request.agent(app);
    editorAgent = request.agent(app);
    superCsrf = (await superAgent.post('/api/v1/auth/login').send({ email: superEmail, password }))
      .body.data.csrfToken;
    editorCsrf = (await editorAgent.post('/api/v1/auth/login').send({ email: editorEmail, password }))
      .body.data.csrfToken;
  });

  afterAll(async () => {
    const prisma = getPrisma();
    const footerMenu = await prisma.menu.findUnique({ where: { key: 'footer' } });
    if (footerMenu) {
      await prisma.menuItem.deleteMany({
        where: { menuId: footerMenu.id, label: 'Hidden Draft Link' },
      });
    }
    if (pageId) {
      await prisma.page.deleteMany({ where: { id: pageId } });
    }
    await prisma.user.deleteMany({ where: { email: { in: [superEmail, editorEmail] } } });
    await disconnectPrisma();
  });

  it('hides unpublished menu targets on public site-context and shows them once published', async () => {
    const pageRes = await editorAgent
      .post('/api/v1/admin/pages')
      .set('X-CSRF-Token', editorCsrf)
      .send({ title: 'Menu Target', slug: `menu-target-${suffix}` });
    expect(pageRes.status).toBe(201);
    pageId = pageRes.body.data.id;

    const menuRes = await editorAgent
      .put('/api/v1/admin/menus/footer')
      .set('X-CSRF-Token', editorCsrf)
      .send({
        items: [
          {
            id: 'tmp1',
            parentId: null,
            label: 'Hidden Draft Link',
            linkType: 'PAGE',
            targetId: pageId,
            openInNewTab: false,
            sortOrder: 0,
          },
        ],
      });
    expect(menuRes.status).toBe(200);

    const ctxBefore = await request(app).get('/api/v1/public/site-context');
    expect(ctxBefore.status).toBe(200);
    expect(ctxBefore.body.data.menus.footer).toHaveLength(0);

    await editorAgent
      .post(`/api/v1/admin/pages/${pageId}/publish`)
      .set('X-CSRF-Token', editorCsrf);

    const ctxAfter = await request(app).get('/api/v1/public/site-context');
    expect(ctxAfter.status).toBe(200);
    expect(ctxAfter.body.data.menus.footer).toHaveLength(1);
    expect(ctxAfter.body.data.menus.footer[0].url).toBe(`/menu-target-${suffix}`);
  });

  it('enforces SUPER_ADMIN only on donate settings', async () => {
    const denied = await editorAgent
      .patch('/api/v1/admin/settings/donate')
      .set('X-CSRF-Token', editorCsrf)
      .send({ upiId: 'hacked@upi' });
    expect(denied.status).toBe(403);

    const allowed = await superAgent
      .patch('/api/v1/admin/settings/donate')
      .set('X-CSRF-Token', superCsrf)
      .send({ accountName: 'CITC Foundation', upiId: '[Placeholder: citcfoundation@upi]' });
    expect(allowed.status).toBe(200);
  });
});

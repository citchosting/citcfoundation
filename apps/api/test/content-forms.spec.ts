import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import { createApp } from '../src/app.js';
import { disconnectPrisma, getPrisma } from '../src/db.js';
import { escapeCsvCell } from '../src/routes/admin-forms.js';

describe('NGO Content, Forms & CSV Export', () => {
  const app = createApp();
  const suffix = Date.now();
  const email = `forms-editor-${suffix}@citcfoundation.com`;
  const password = 'TestPassword123!';
  let agent: ReturnType<typeof request.agent>;
  let csrfToken = '';
  let programId = '';
  let submissionId = '';

  beforeAll(async () => {
    const prisma = getPrisma();
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await prisma.user.create({
      data: { email, name: 'Forms Editor', passwordHash, role: 'EDITOR', isActive: true },
    });
    agent = request.agent(app);
    csrfToken = (await agent.post('/api/v1/auth/login').send({ email, password })).body.data
      .csrfToken;
  });

  afterAll(async () => {
    const prisma = getPrisma();
    if (programId) await prisma.program.deleteMany({ where: { id: programId } });
    if (submissionId) await prisma.formSubmission.deleteMany({ where: { id: submissionId } });
    await prisma.user.deleteMany({ where: { email } });
    await disconnectPrisma();
  });

  it('escapes CSV formula injection characters', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+123')).toBe('"\'+123"');
    expect(escapeCsvCell('normal text')).toBe('"normal text"');
  });

  it('creates and publishes an NGO program', async () => {
    const res = await agent
      .post('/api/v1/admin/content/programs')
      .set('X-CSRF-Token', csrfToken)
      .send({ title: `Digital Literacy ${suffix}`, summary: 'Community classes' });
    expect(res.status).toBe(201);
    programId = res.body.data.id;

    const pub = await agent
      .post(`/api/v1/admin/content/programs/${programId}/publish`)
      .set('X-CSRF-Token', csrfToken);
    expect(pub.status).toBe(200);

    const pubGet = await request(app).get(`/api/v1/public/content/programs/${res.body.data.slug}`);
    expect(pubGet.status).toBe(200);
  });

  it('saves form submission to DB and exports safe CSV', async () => {
    const subRes = await request(app)
      .post('/api/v1/public/forms/contact/submit')
      .send({
        name: '=EvilFormula',
        email: 'visitor@example.com',
        message: 'Hello CITC Foundation',
        _hp: '',
      });
    expect(subRes.status).toBe(201);
    submissionId = subRes.body.data.id;

    const formsRes = await agent.get('/api/v1/admin/forms');
    const contactForm = formsRes.body.data.find((f: { key: string }) => f.key === 'contact');
    expect(contactForm).toBeTruthy();

    const csvRes = await agent.get(`/api/v1/admin/forms/${contactForm.id}/submissions/export.csv`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain("'=EvilFormula");
  });
});

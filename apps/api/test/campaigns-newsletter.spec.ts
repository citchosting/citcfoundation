import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadConfig } from '@citcf/config';
import { createApp } from '../src/app.js';
import { disconnectPrisma, getPrisma } from '../src/db.js';
import { processAndSaveUpload, removeMediaFiles } from '../src/lib/media-processor.js';

describe('Campaigns, Newsletter & PNG Transparency', () => {
  const app = createApp();
  const suffix = Date.now();
  const email = `campaign-editor-${suffix}@citcfoundation.com`;
  const subEmail = `sub-${suffix}@example.com`;
  const password = 'TestPassword123!';
  let agent: ReturnType<typeof request.agent>;
  let csrfToken = '';
  let campaignId = '';

  beforeAll(async () => {
    const prisma = getPrisma();
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await prisma.user.create({
      data: { email, name: 'Campaign Editor', passwordHash, role: 'EDITOR', isActive: true },
    });
    agent = request.agent(app);
    csrfToken = (await agent.post('/api/v1/auth/login').send({ email, password })).body.data
      .csrfToken;
  });

  afterAll(async () => {
    const prisma = getPrisma();
    if (campaignId) await prisma.campaign.deleteMany({ where: { id: campaignId } });
    await prisma.newsletterSubscriber.deleteMany({ where: { email: subEmail } });
    await prisma.user.deleteMany({ where: { email } });
    await disconnectPrisma();
  });

  it('creates, publishes, and serves a campaign publicly', async () => {
    const res = await agent
      .post('/api/v1/admin/campaigns')
      .set('X-CSRF-Token', csrfToken)
      .send({
        title: `Winter Relief ${suffix}`,
        summary: 'Warm blankets and food kits',
        suggestedAmounts: [500, 1500, 3000],
      });
    expect(res.status).toBe(201);
    campaignId = res.body.data.id;

    const pub = await agent
      .post(`/api/v1/admin/campaigns/${campaignId}/publish`)
      .set('X-CSRF-Token', csrfToken);
    expect(pub.status).toBe(200);

    const pubGet = await request(app).get(`/api/v1/public/campaigns/${res.body.data.slug}`);
    expect(pubGet.status).toBe(200);
    expect(pubGet.body.data.suggestedAmounts).toEqual([500, 1500, 3000]);
  });

  it('subscribes to newsletter, blocks duplicates, and exports CSV', async () => {
    const sub1 = await request(app)
      .post('/api/v1/public/newsletter/subscribe')
      .send({ email: subEmail, consent: true });
    expect(sub1.status).toBe(201);

    const dup = await request(app)
      .post('/api/v1/public/newsletter/subscribe')
      .send({ email: subEmail, consent: true });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('ALREADY_SUBSCRIBED');

    const csv = await agent.get('/api/v1/admin/newsletter/export.csv');
    expect(csv.status).toBe(200);
    expect(csv.text).toContain(subEmail);
  });

  it('preserves PNG alpha transparency when converting hero cut-out PNG to WebP', async () => {
    const rgbaPng = await sharp({
      create: {
        width: 400,
        height: 400,
        channels: 4,
        background: { r: 245, g: 169, b: 192, alpha: 0 },
      },
    })
      .png()
      .toBuffer();

    const processed = await processAndSaveUpload(rgbaPng);
    try {
      const config = loadConfig();
      const medPath = join(
        config.UPLOAD_DIR,
        'public',
        processed.variants.medium!.replace('/uploads/', ''),
      );
      const outMeta = await sharp(await readFile(medPath)).metadata();
      expect(outMeta.format).toBe('webp');
      expect(outMeta.hasAlpha).toBe(true);
    } finally {
      await removeMediaFiles(processed.filename, processed.variants);
    }
  });
});

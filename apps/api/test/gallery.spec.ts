import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import sharp from 'sharp';
import { createApp } from '../src/app.js';
import { disconnectPrisma, getPrisma } from '../src/db.js';

describe('Gallery Albums & Items', () => {
  const app = createApp();
  const suffix = Date.now();
  const email = `gallery-editor-${suffix}@citcfoundation.com`;
  const password = 'TestPassword123!';
  let agent: ReturnType<typeof request.agent>;
  let csrfToken = '';
  let albumId = '';
  let mediaId = '';

  beforeAll(async () => {
    const prisma = getPrisma();
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await prisma.user.create({
      data: { email, name: 'Gallery Editor', passwordHash, role: 'EDITOR', isActive: true },
    });
    agent = request.agent(app);
    csrfToken = (await agent.post('/api/v1/auth/login').send({ email, password })).body.data
      .csrfToken;
  });

  afterAll(async () => {
    const prisma = getPrisma();
    if (albumId) await prisma.album.deleteMany({ where: { id: albumId } });
    if (mediaId) await prisma.media.deleteMany({ where: { id: mediaId } });
    await prisma.user.deleteMany({ where: { email } });
    await disconnectPrisma();
  });

  it('blocks publishing album without consent, then publishes and serves once consent is marked', async () => {
    const pngBuffer = await sharp({
      create: { width: 800, height: 600, channels: 3, background: { r: 20, g: 33, b: 61 } },
    })
      .png()
      .toBuffer();

    const uploadRes = await agent
      .post('/api/v1/admin/media/upload')
      .set('X-CSRF-Token', csrfToken)
      .attach('files', pngBuffer, 'event.png');
    mediaId = uploadRes.body.data.created[0].id;

    const albumRes = await agent
      .post('/api/v1/admin/albums')
      .set('X-CSRF-Token', csrfToken)
      .send({
        title: `Community Event ${suffix}`,
        eventDate: '2026-06-15T00:00:00.000Z',
        location: 'Mohali',
      });
    expect(albumRes.status).toBe(201);
    albumId = albumRes.body.data.id;

    const addItemsRes = await agent
      .post(`/api/v1/admin/albums/${albumId}/items`)
      .set('X-CSRF-Token', csrfToken)
      .send({ mediaIds: [mediaId] });
    expect(addItemsRes.status).toBe(201);

    // Publish blocked while consentOnFile is false
    const pubBlocked = await agent
      .post(`/api/v1/admin/albums/${albumId}/publish`)
      .set('X-CSRF-Token', csrfToken);
    expect(pubBlocked.status).toBe(400);
    expect(pubBlocked.body.error.code).toBe('CONSENT_REQUIRED');

    // Mark consent on file
    const consentRes = await agent
      .patch(`/api/v1/admin/media/${mediaId}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ consentOnFile: true });
    expect(consentRes.status).toBe(200);

    // Now publish succeeds
    const pubRes = await agent
      .post(`/api/v1/admin/albums/${albumId}/publish`)
      .set('X-CSRF-Token', csrfToken);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.warnings).toHaveLength(0);

    const listRes = await request(app).get('/api/v1/public/albums?year=2026');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.albums.some((a: { id: string }) => a.id === albumId)).toBe(true);
  });
});

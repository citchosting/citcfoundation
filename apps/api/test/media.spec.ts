import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadConfig } from '@citcf/config';
import { createApp } from '../src/app.js';
import { disconnectPrisma, getPrisma } from '../src/db.js';

describe('Media Library & Image Processing', () => {
  const app = createApp();
  const suffix = Date.now();
  const email = `media-admin-${suffix}@citcfoundation.com`;
  const password = 'TestPassword123!';
  let agent: ReturnType<typeof request.agent>;
  let csrfToken = '';
  let createdMediaId = '';

  beforeAll(async () => {
    const prisma = getPrisma();
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await prisma.user.create({
      data: { email, name: 'Media Admin', passwordHash, role: 'SUPER_ADMIN', isActive: true },
    });
    agent = request.agent(app);
    const loginRes = await agent.post('/api/v1/auth/login').send({ email, password });
    csrfToken = loginRes.body.data.csrfToken as string;
  });

  afterAll(async () => {
    const prisma = getPrisma();
    if (createdMediaId) {
      await prisma.media.deleteMany({ where: { id: createdMediaId } });
    }
    await prisma.user.deleteMany({ where: { email } });
    await disconnectPrisma();
  });

  it('rejects SVG uploads', async () => {
    const svgBuffer = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const res = await agent
      .post('/api/v1/admin/media/upload')
      .set('X-CSRF-Token', csrfToken)
      .attach('files', svgBuffer, 'evil.svg');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('UPLOAD_FAILED');
  });

  it('processes a valid PNG into EXIF-stripped WebP variants and enforces in-use delete protection', async () => {
    const pngBuffer = await sharp({
      create: { width: 1200, height: 800, channels: 3, background: { r: 31, g: 111, b: 74 } },
    })
      .png()
      .toBuffer();

    const uploadRes = await agent
      .post('/api/v1/admin/media/upload')
      .set('X-CSRF-Token', csrfToken)
      .attach('files', pngBuffer, 'community.png');

    expect(uploadRes.status).toBe(201);
    const item = uploadRes.body.data.created[0];
    createdMediaId = item.id;
    expect(item.kind).toBe('IMAGE');
    expect(item.variants.thumb).toMatch(/^\/uploads\/.+\.webp$/);
    expect(item.variants.medium).toMatch(/^\/uploads\/.+\.webp$/);
    expect(item.variants.large).toMatch(/^\/uploads\/.+\.webp$/);

    // Verify EXIF stripped on generated WebP
    const config = loadConfig();
    const largePath = join(config.UPLOAD_DIR, 'public', item.variants.large.replace('/uploads/', ''));
    const largeBuf = await readFile(largePath);
    const meta = await sharp(largeBuf).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.exif).toBeUndefined();

    // Link media to a page and confirm delete is blocked with 409 MEDIA_IN_USE
    const prisma = getPrisma();
    const page = await prisma.page.create({
      data: {
        title: 'Media Usage Test',
        slug: `media-usage-${suffix}`,
        shareImageId: createdMediaId,
      },
    });

    try {
      const delBlocked = await agent
        .delete(`/api/v1/admin/media/${createdMediaId}`)
        .set('X-CSRF-Token', csrfToken);
      expect(delBlocked.status).toBe(409);
      expect(delBlocked.body.error.code).toBe('MEDIA_IN_USE');
    } finally {
      await prisma.page.delete({ where: { id: page.id } });
    }

    // Now delete succeeds
    const delOk = await agent
      .delete(`/api/v1/admin/media/${createdMediaId}`)
      .set('X-CSRF-Token', csrfToken);
    expect(delOk.status).toBe(200);
    createdMediaId = '';
  });
});

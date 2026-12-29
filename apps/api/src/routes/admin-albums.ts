import { Router, type Router as ExpressRouter } from 'express';
import { z } from 'zod';
import { normalizeSlug } from '@citcf/shared';
import { getPrisma } from '../db.js';
import { recordAuditLog } from '../lib/audit.js';
import { requirePermission, type RequestWithAuth } from '../middleware/auth.js';

export const adminAlbumsRouter: ExpressRouter = Router();

const CreateAlbumSchema = z.object({
  title: z.string().min(1).max(160),
  slug: z.string().max(180).optional(),
  description: z.string().max(1000).default(''),
  eventDate: z.string().datetime().nullable().optional(),
  location: z.string().max(160).nullable().optional(),
  programId: z.string().nullable().optional(),
});

const UpdateAlbumSchema = CreateAlbumSchema.partial().extend({
  coverMediaId: z.string().nullable().optional(),
  sortOrder: z.number().int().optional(),
});

adminAlbumsRouter.get('/', requirePermission('albums.read'), async (_req, res) => {
  const prisma = getPrisma();
  const albums = await prisma.album.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    include: {
      coverMedia: { select: { id: true, variants: true, altText: true } },
      program: { select: { id: true, title: true } },
      _count: { select: { items: true } },
    },
  });
  res.json({ data: albums });
});

adminAlbumsRouter.get('/:id', requirePermission('albums.read'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const album = await prisma.album.findUnique({
    where: { id },
    include: {
      items: {
        orderBy: { sortOrder: 'asc' },
        include: { media: true },
      },
      program: { select: { id: true, title: true } },
    },
  });
  if (!album || album.deletedAt) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Album not found' } });
    return;
  }
  res.json({ data: album });
});

adminAlbumsRouter.post('/', requirePermission('albums.write'), async (req: RequestWithAuth, res) => {
  const parsed = CreateAlbumSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid album payload' } });
    return;
  }

  const slug = normalizeSlug(parsed.data.slug || parsed.data.title);
  if (!slug) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid slug required' } });
    return;
  }

  const prisma = getPrisma();
  const existing = await prisma.album.findUnique({ where: { slug } });
  if (existing) {
    res.status(409).json({ error: { code: 'SLUG_EXISTS', message: 'Album slug already exists' } });
    return;
  }

  const album = await prisma.album.create({
    data: {
      title: parsed.data.title.trim(),
      slug,
      description: parsed.data.description,
      eventDate: parsed.data.eventDate ? new Date(parsed.data.eventDate) : null,
      location: parsed.data.location ?? null,
      programId: parsed.data.programId ?? null,
    },
  });

  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'album.create',
    resource: 'album',
    resourceId: album.id,
    summary: `Created album "${album.title}"`,
    ip: req.ip,
  });

  res.status(201).json({ data: album });
});

adminAlbumsRouter.patch('/:id', requirePermission('albums.write'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  const parsed = UpdateAlbumSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid album update' } });
    return;
  }

  const prisma = getPrisma();
  const updated = await prisma.album.update({
    where: { id },
    data: {
      title: parsed.data.title?.trim(),
      slug: parsed.data.slug ? normalizeSlug(parsed.data.slug) : undefined,
      description: parsed.data.description,
      eventDate:
        parsed.data.eventDate !== undefined
          ? parsed.data.eventDate
            ? new Date(parsed.data.eventDate)
            : null
          : undefined,
      location: parsed.data.location,
      programId: parsed.data.programId,
      coverMediaId: parsed.data.coverMediaId,
      sortOrder: parsed.data.sortOrder,
    },
  });

  res.json({ data: updated });
});

adminAlbumsRouter.post('/:id/publish', requirePermission('albums.publish'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const album = await prisma.album.findUnique({
    where: { id },
    include: { items: { include: { media: { select: { id: true, originalName: true, consentOnFile: true } } } } },
  });
  if (!album || album.deletedAt) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Album not found' } });
    return;
  }

  const unconsented = album.items
    .filter((i) => !i.media.consentOnFile)
    .map((i) => i.media.originalName);

  if (unconsented.length > 0) {
    res.status(400).json({
      error: {
        code: 'CONSENT_REQUIRED',
        message: `Cannot publish album: ${unconsented.length} photo(s) do not have consent marked on file (${unconsented.slice(0, 3).join(', ')}).`,
        details: unconsented,
      },
    });
    return;
  }

  const updated = await prisma.album.update({
    where: { id },
    data: { status: 'PUBLISHED', publishedAt: album.publishedAt ?? new Date() },
  });

  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'album.publish',
    resource: 'album',
    resourceId: id,
    summary: `Published album "${updated.title}"`,
    ip: req.ip,
  });

  res.json({
    data: updated,
    warnings: [],
  });
});

adminAlbumsRouter.post('/:id/unpublish', requirePermission('albums.publish'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const updated = await prisma.album.update({ where: { id }, data: { status: 'DRAFT' } });
  res.json({ data: updated });
});

adminAlbumsRouter.delete('/:id', requirePermission('albums.delete'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  await prisma.album.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } });
  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'album.delete',
    resource: 'album',
    resourceId: id,
    summary: `Deleted album ${id}`,
    ip: req.ip,
  });
  res.json({ data: { ok: true } });
});

adminAlbumsRouter.post('/:id/items', requirePermission('albums.write'), async (req: RequestWithAuth, res) => {
  const albumId = String(req.params.id);
  const parsed = z.object({ mediaIds: z.array(z.string()).min(1).max(50) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'mediaIds array required' } });
    return;
  }

  const prisma = getPrisma();
  const maxOrder = await prisma.albumItem.aggregate({
    where: { albumId },
    _max: { sortOrder: true },
  });
  let nextOrder = (maxOrder._max.sortOrder ?? -1) + 1;

  const created = [];
  for (const mediaId of parsed.data.mediaIds) {
    const item = await prisma.albumItem.upsert({
      where: { albumId_mediaId: { albumId, mediaId } },
      update: {},
      create: { albumId, mediaId, sortOrder: nextOrder++ },
    });
    created.push(item);
  }

  // Set cover if album doesn't have one
  const album = await prisma.album.findUnique({ where: { id: albumId } });
  if (album && !album.coverMediaId && parsed.data.mediaIds[0]) {
    await prisma.album.update({
      where: { id: albumId },
      data: { coverMediaId: parsed.data.mediaIds[0] },
    });
  }

  res.status(201).json({ data: created });
});

adminAlbumsRouter.patch('/:id/items/reorder', requirePermission('albums.write'), async (req, res) => {
  const albumId = String(req.params.id);
  const parsed = z
    .object({ items: z.array(z.object({ id: z.string(), sortOrder: z.number().int().min(0) })) })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid reorder payload' } });
    return;
  }

  const prisma = getPrisma();
  await prisma.$transaction(
    parsed.data.items.map((item) =>
      prisma.albumItem.updateMany({
        where: { id: item.id, albumId },
        data: { sortOrder: item.sortOrder },
      }),
    ),
  );
  res.json({ data: { ok: true } });
});

adminAlbumsRouter.patch('/:id/items/:itemId', requirePermission('albums.write'), async (req, res) => {
  const albumId = String(req.params.id);
  const itemId = String(req.params.itemId);
  const parsed = z
    .object({
      caption: z.string().max(400).optional(),
      altTextOverride: z.string().max(300).nullable().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid item update' } });
    return;
  }

  const prisma = getPrisma();
  const updated = await prisma.albumItem.updateMany({
    where: { id: itemId, albumId },
    data: parsed.data,
  });
  res.json({ data: updated });
});

adminAlbumsRouter.post('/:id/items/move', requirePermission('albums.write'), async (req, res) => {
  const sourceAlbumId = String(req.params.id);
  const parsed = z
    .object({ itemIds: z.array(z.string()).min(1), targetAlbumId: z.string().min(1) })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid move payload' } });
    return;
  }

  const prisma = getPrisma();
  await prisma.albumItem.updateMany({
    where: { id: { in: parsed.data.itemIds }, albumId: sourceAlbumId },
    data: { albumId: parsed.data.targetAlbumId },
  });
  res.json({ data: { ok: true } });
});

adminAlbumsRouter.post('/:id/items/bulk-delete', requirePermission('albums.write'), async (req, res) => {
  const albumId = String(req.params.id);
  const parsed = z.object({ itemIds: z.array(z.string()).min(1) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'itemIds required' } });
    return;
  }

  const prisma = getPrisma();
  await prisma.albumItem.deleteMany({
    where: { id: { in: parsed.data.itemIds }, albumId },
  });
  res.json({ data: { ok: true } });
});

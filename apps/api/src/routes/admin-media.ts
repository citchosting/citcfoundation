import { Router, type Router as ExpressRouter } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { loadConfig } from '@citcf/config';
import { getPrisma } from '../db.js';
import { recordAuditLog } from '../lib/audit.js';
import { processAndSaveUpload, removeMediaFiles } from '../lib/media-processor.js';
import { requirePermission, type RequestWithAuth } from '../middleware/auth.js';

export const adminMediaRouter: ExpressRouter = Router();

const config = loadConfig();
const maxBytes = config.MAX_UPLOAD_MB * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxBytes,
    files: 20,
  },
});

adminMediaRouter.get('/folders', requirePermission('media.read'), async (_req, res) => {
  const prisma = getPrisma();
  const folders = await prisma.mediaFolder.findMany({
    orderBy: { name: 'asc' },
  });
  res.json({ data: folders });
});

adminMediaRouter.post('/folders', requirePermission('media.write'), async (req: RequestWithAuth, res) => {
  const schema = z.object({
    name: z.string().min(1).max(80),
    parentId: z.string().nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid folder name' } });
    return;
  }

  const prisma = getPrisma();
  const folder = await prisma.mediaFolder.create({
    data: { name: parsed.data.name.trim(), parentId: parsed.data.parentId ?? null },
  });

  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'media_folder.create',
    resource: 'media_folder',
    resourceId: folder.id,
    summary: `Created media folder "${folder.name}"`,
    ip: req.ip,
  });

  res.status(201).json({ data: folder });
});

adminMediaRouter.get('/', requirePermission('media.read'), async (req, res) => {
  const page = Math.max(1, Number(req.query.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize ?? 24)));
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const folderId = typeof req.query.folderId === 'string' && req.query.folderId ? req.query.folderId : undefined;
  const kind: 'IMAGE' | 'PDF' | undefined =
    req.query.kind === 'IMAGE' || req.query.kind === 'PDF' ? req.query.kind : undefined;

  const prisma = getPrisma();
  const where = {
    deletedAt: null,
    ...(folderId ? { folderId } : {}),
    ...(kind ? { kind } : {}),
    ...(search
      ? {
          OR: [
            { originalName: { contains: search, mode: 'insensitive' as const } },
            { altText: { contains: search, mode: 'insensitive' as const } },
            { caption: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.media.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.media.count({ where }),
  ]);

  res.json({ data: items, meta: { page, pageSize, total } });
});

adminMediaRouter.post(
  '/upload',
  requirePermission('media.write'),
  upload.array('files', 20),
  async (req: RequestWithAuth, res) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (files.length === 0) {
      res.status(400).json({
        error: { code: 'NO_FILES', message: 'At least one file is required' },
      });
      return;
    }

    const folderId = typeof req.body?.folderId === 'string' && req.body.folderId ? req.body.folderId : null;
    const consentOnFile = req.body?.consentOnFile === 'true' || req.body?.consentOnFile === true;
    const prisma = getPrisma();
    const created = [];
    const errors: Array<{ originalName: string; message: string }> = [];

    for (const file of files) {
      try {
        const processed = await processAndSaveUpload(file.buffer);
        const row = await prisma.media.create({
          data: {
            folderId,
            filename: processed.filename,
            originalName: file.originalname.slice(0, 200),
            mimeType: processed.mimeType,
            kind: processed.kind,
            sizeBytes: processed.sizeBytes,
            width: processed.width,
            height: processed.height,
            variants: processed.variants,
            consentOnFile,
            uploadedById: req.authUser?.id ?? null,
          },
        });
        created.push(row);
      } catch (err) {
        errors.push({
          originalName: file.originalname,
          message: err instanceof Error ? err.message : 'Upload failed',
        });
      }
    }

    if (created.length > 0) {
      await recordAuditLog({
        userId: req.authUser?.id,
        action: 'media.upload',
        resource: 'media',
        summary: `Uploaded ${created.length} media file(s)`,
        ip: req.ip,
      });
    }

    if (created.length === 0 && errors.length > 0) {
      res.status(400).json({
        error: {
          code: 'UPLOAD_FAILED',
          message: errors[0]?.message ?? 'All uploads failed',
          details: errors,
        },
      });
      return;
    }

    res.status(201).json({ data: { created, errors } });
  },
);

async function getMediaUsage(mediaId: string) {
  const prisma = getPrisma();
  const [
    pages,
    albums,
    albumItems,
    programs,
    posts,
    events,
    teamMembers,
    testimonials,
    partners,
    documents,
  ] = await Promise.all([
    prisma.page.findMany({ where: { shareImageId: mediaId, deletedAt: null }, select: { id: true, title: true } }),
    prisma.album.findMany({ where: { coverMediaId: mediaId, deletedAt: null }, select: { id: true, title: true } }),
    prisma.albumItem.findMany({
      where: { mediaId },
      select: { album: { select: { id: true, title: true } } },
    }),
    prisma.program.findMany({ where: { coverMediaId: mediaId, deletedAt: null }, select: { id: true, title: true } }),
    prisma.post.findMany({ where: { coverMediaId: mediaId, deletedAt: null }, select: { id: true, title: true } }),
    prisma.event.findMany({ where: { coverMediaId: mediaId, deletedAt: null }, select: { id: true, title: true } }),
    prisma.teamMember.findMany({ where: { photoMediaId: mediaId, deletedAt: null }, select: { id: true, name: true } }),
    prisma.testimonial.findMany({ where: { photoMediaId: mediaId, deletedAt: null }, select: { id: true, authorName: true } }),
    prisma.partner.findMany({ where: { logoMediaId: mediaId, deletedAt: null }, select: { id: true, name: true } }),
    prisma.document.findMany({ where: { mediaId, deletedAt: null }, select: { id: true, title: true } }),
  ]);

  const references: Array<{ type: string; id: string; label: string }> = [
    ...pages.map((p) => ({ type: 'page', id: p.id, label: p.title })),
    ...albums.map((a) => ({ type: 'album', id: a.id, label: a.title })),
    ...albumItems.map((i) => ({ type: 'album_item', id: i.album.id, label: i.album.title })),
    ...programs.map((p) => ({ type: 'program', id: p.id, label: p.title })),
    ...posts.map((p) => ({ type: 'post', id: p.id, label: p.title })),
    ...events.map((e) => ({ type: 'event', id: e.id, label: e.title })),
    ...teamMembers.map((t) => ({ type: 'team', id: t.id, label: t.name })),
    ...testimonials.map((t) => ({ type: 'testimonial', id: t.id, label: t.authorName })),
    ...partners.map((p) => ({ type: 'partner', id: p.id, label: p.name })),
    ...documents.map((d) => ({ type: 'document', id: d.id, label: d.title })),
  ];

  return references;
}

adminMediaRouter.get('/:id/usage', requirePermission('media.read'), async (req, res) => {
  const id = String(req.params.id);
  const references = await getMediaUsage(id);
  res.json({ data: references });
});

adminMediaRouter.patch('/:id', requirePermission('media.write'), async (req: RequestWithAuth, res) => {
  const schema = z.object({
    altText: z.string().max(300).optional(),
    caption: z.string().max(500).optional(),
    tags: z.array(z.string().max(40)).max(20).optional(),
    folderId: z.string().nullable().optional(),
    consentOnFile: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid media update' } });
    return;
  }

  const id = String(req.params.id);
  const prisma = getPrisma();
  const existing = await prisma.media.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Media not found' } });
    return;
  }

  const updated = await prisma.media.update({
    where: { id },
    data: parsed.data,
  });

  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'media.update',
    resource: 'media',
    resourceId: id,
    summary: `Updated media "${existing.originalName}"`,
    ip: req.ip,
  });

  res.json({ data: updated });
});

adminMediaRouter.delete('/:id', requirePermission('media.delete'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const existing = await prisma.media.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Media not found' } });
    return;
  }

  const usage = await getMediaUsage(id);
  if (usage.length > 0) {
    res.status(409).json({
      error: {
        code: 'MEDIA_IN_USE',
        message: 'Cannot delete media while it is used in published or draft content',
        details: usage,
      },
    });
    return;
  }

  await prisma.media.delete({ where: { id } });
  await removeMediaFiles(existing.filename, (existing.variants ?? {}) as Record<string, unknown>);

  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'media.delete',
    resource: 'media',
    resourceId: id,
    summary: `Deleted media "${existing.originalName}"`,
    ip: req.ip,
  });

  res.json({ data: { ok: true } });
});

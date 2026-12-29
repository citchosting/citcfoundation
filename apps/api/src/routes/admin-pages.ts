import { Router, type Router as ExpressRouter } from 'express';
import { z } from 'zod';
import {
  normalizeSlug,
  PageBlocksSchema,
  PageTemplateSchema,
  type Block,
} from '@citcf/shared';
import type { Prisma } from '../../../../generated/prisma/client.js';
import { getPrisma } from '../db.js';
import { recordAuditLog } from '../lib/audit.js';
import { sanitizeBlocks } from '../lib/sanitize.js';
import { resolveBlockContext } from '../lib/resolve-blocks.js';
import { requirePermission, type RequestWithAuth } from '../middleware/auth.js';

export const adminPagesRouter: ExpressRouter = Router();

const CreatePageSchema = z.object({
  title: z.string().min(1).max(160),
  slug: z.string().max(200),
  template: PageTemplateSchema.default('DEFAULT'),
  isHome: z.boolean().default(false),
});

const UpdatePageSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  slug: z.string().max(200).optional(),
  template: PageTemplateSchema.optional(),
  isHome: z.boolean().optional(),
  draftBlocks: PageBlocksSchema.optional(),
  seoTitle: z.string().max(160).nullable().optional(),
  seoDescription: z.string().max(320).nullable().optional(),
  shareImageId: z.string().nullable().optional(),
  noindex: z.boolean().optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
  version: z.number().int().positive(),
  saveRevision: z.boolean().optional(),
});

adminPagesRouter.get('/', requirePermission('pages.read'), async (req, res) => {
  const trash = req.query.trash === 'true';
  const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  const prisma = getPrisma();
  const pages = await prisma.page.findMany({
    where: {
      deletedAt: trash ? { not: null } : null,
      ...(status ? { status: status as 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'ARCHIVED' } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { slug: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    orderBy: [{ isHome: 'desc' }, { updatedAt: 'desc' }],
    select: {
      id: true,
      title: true,
      slug: true,
      isHome: true,
      template: true,
      status: true,
      version: true,
      publishedAt: true,
      updatedAt: true,
      deletedAt: true,
    },
  });

  res.json({ data: pages });
});

adminPagesRouter.get('/:id', requirePermission('pages.read'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const page = await prisma.page.findUnique({ where: { id } });
  if (!page) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Page not found' } });
    return;
  }
  res.json({ data: page });
});

adminPagesRouter.post('/', requirePermission('pages.write'), async (req: RequestWithAuth, res) => {
  const parsed = CreatePageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Invalid page payload', details: parsed.error.flatten() },
    });
    return;
  }

  const slug = parsed.data.isHome ? 'home' : normalizeSlug(parsed.data.slug || parsed.data.title);
  if (!slug) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Slug is required' } });
    return;
  }

  const prisma = getPrisma();
  const existing = await prisma.page.findUnique({ where: { slug } });
  if (existing) {
    res.status(409).json({ error: { code: 'SLUG_EXISTS', message: `Slug "${slug}" is already in use` } });
    return;
  }

  const page = await prisma.$transaction(async (tx) => {
    if (parsed.data.isHome) {
      await tx.page.updateMany({ where: { isHome: true }, data: { isHome: false } });
    }
    return tx.page.create({
      data: {
        title: parsed.data.title.trim(),
        slug,
        template: parsed.data.template,
        isHome: parsed.data.isHome,
        draftBlocks: [],
        createdById: req.authUser?.id ?? null,
        updatedById: req.authUser?.id ?? null,
      },
    });
  });

  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'page.create',
    resource: 'page',
    resourceId: page.id,
    summary: `Created page "${page.title}" (/${page.slug})`,
    ip: req.ip,
  });

  res.status(201).json({ data: page });
});

adminPagesRouter.patch('/:id', requirePermission('pages.write'), async (req: RequestWithAuth, res) => {
  const parsed = UpdatePageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Invalid page update', details: parsed.error.flatten() },
    });
    return;
  }

  const id = String(req.params.id);
  const prisma = getPrisma();
  const existing = await prisma.page.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Page not found' } });
    return;
  }

  if (existing.version !== parsed.data.version) {
    res.status(409).json({
      error: {
        code: 'STALE_VERSION',
        message: 'This page was modified elsewhere. Reload before saving.',
      },
    });
    return;
  }

  let nextSlug = existing.slug;
  if (parsed.data.slug !== undefined) {
    nextSlug = normalizeSlug(parsed.data.slug);
    if (!nextSlug) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Slug cannot be empty' } });
      return;
    }
    if (nextSlug !== existing.slug) {
      const clash = await prisma.page.findUnique({ where: { slug: nextSlug } });
      if (clash) {
        res.status(409).json({ error: { code: 'SLUG_EXISTS', message: `Slug "${nextSlug}" is already in use` } });
        return;
      }
    }
  }

  const sanitizedBlocks = parsed.data.draftBlocks
    ? sanitizeBlocks(parsed.data.draftBlocks)
    : undefined;

  const updated = await prisma.$transaction(async (tx) => {
    if (parsed.data.isHome) {
      await tx.page.updateMany({ where: { isHome: true, id: { not: id } }, data: { isHome: false } });
    }

    // Create 301 redirect if a published page's slug changed
    if (existing.status === 'PUBLISHED' && nextSlug !== existing.slug && !existing.isHome) {
      const fromPath = `/${existing.slug}`;
      const toPath = `/${nextSlug}`;
      await tx.redirect.upsert({
        where: { fromPath },
        update: { toPath, statusCode: 301, isActive: true },
        create: { fromPath, toPath, statusCode: 301, isActive: true },
      });
    }

    const nextVersion = existing.version + 1;
    const saved = await tx.page.update({
      where: { id },
      data: {
        title: parsed.data.title?.trim(),
        slug: nextSlug,
        template: parsed.data.template,
        isHome: parsed.data.isHome,
        draftBlocks: sanitizedBlocks as Prisma.InputJsonValue | undefined,
        seoTitle: parsed.data.seoTitle,
        seoDescription: parsed.data.seoDescription,
        shareImageId: parsed.data.shareImageId,
        noindex: parsed.data.noindex,
        scheduledAt: parsed.data.scheduledAt ? new Date(parsed.data.scheduledAt) : parsed.data.scheduledAt === null ? null : undefined,
        status: parsed.data.scheduledAt && existing.status === 'DRAFT' ? 'SCHEDULED' : undefined,
        version: nextVersion,
        updatedById: req.authUser?.id ?? null,
      },
    });

    if (parsed.data.saveRevision) {
      await tx.pageRevision.create({
        data: {
          pageId: id,
          version: nextVersion,
          title: saved.title,
          blocks: saved.draftBlocks as Prisma.InputJsonValue,
          createdById: req.authUser?.id ?? null,
        },
      });
    }

    return saved;
  });

  res.json({ data: updated });
});

adminPagesRouter.get('/:id/preview', requirePermission('pages.read'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const page = await prisma.page.findUnique({ where: { id } });
  if (!page) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Page not found' } });
    return;
  }
  const blocks = (page.draftBlocks ?? []) as Block[];
  const context = await resolveBlockContext(blocks);
  res.json({ data: { page: { ...page, blocks }, context } });
});

adminPagesRouter.post('/:id/publish', requirePermission('pages.publish'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const existing = await prisma.page.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Page not found' } });
    return;
  }

  const published = await prisma.$transaction(async (tx) => {
    const nextVersion = existing.version + 1;
    const updated = await tx.page.update({
      where: { id },
      data: {
        publishedBlocks: existing.draftBlocks as Prisma.InputJsonValue,
        status: 'PUBLISHED',
        publishedAt: existing.publishedAt ?? new Date(),
        scheduledAt: null,
        version: nextVersion,
        updatedById: req.authUser?.id ?? null,
      },
    });

    await tx.pageRevision.create({
      data: {
        pageId: id,
        version: nextVersion,
        title: updated.title,
        blocks: updated.publishedBlocks as Prisma.InputJsonValue,
        createdById: req.authUser?.id ?? null,
      },
    });

    return updated;
  });

  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'page.publish',
    resource: 'page',
    resourceId: id,
    summary: `Published page "${published.title}" (/${published.slug})`,
    ip: req.ip,
  });

  res.json({ data: published });
});

adminPagesRouter.post('/:id/unpublish', requirePermission('pages.publish'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const updated = await prisma.page.update({
    where: { id },
    data: { status: 'DRAFT', updatedById: req.authUser?.id ?? null },
  });
  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'page.unpublish',
    resource: 'page',
    resourceId: id,
    summary: `Unpublished page "${updated.title}"`,
    ip: req.ip,
  });
  res.json({ data: updated });
});

adminPagesRouter.get('/:id/preview', requirePermission('pages.read'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const page = await prisma.page.findUnique({ where: { id } });
  if (!page) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Page not found' } });
    return;
  }
  const blocks = (page.draftBlocks ?? []) as Block[];
  const context = await resolveBlockContext(blocks);
  res.json({ data: { page: { ...page, blocks }, context } });
});

adminPagesRouter.post('/:id/duplicate', requirePermission('pages.write'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const existing = await prisma.page.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Page not found' } });
    return;
  }

  const copySlug = `${existing.slug}-copy-${Date.now().toString(36)}`;
  const copy = await prisma.page.create({
    data: {
      title: `${existing.title} (Copy)`,
      slug: copySlug,
      template: existing.template,
      status: 'DRAFT',
      draftBlocks: existing.draftBlocks as Prisma.InputJsonValue,
      seoTitle: existing.seoTitle,
      seoDescription: existing.seoDescription,
      createdById: req.authUser?.id ?? null,
      updatedById: req.authUser?.id ?? null,
    },
  });

  res.status(201).json({ data: copy });
});

adminPagesRouter.delete('/:id', requirePermission('pages.delete'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  await prisma.page.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } });
  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'page.trash',
    resource: 'page',
    resourceId: id,
    summary: `Moved page ${id} to trash`,
    ip: req.ip,
  });
  res.json({ data: { ok: true } });
});

adminPagesRouter.post('/:id/restore', requirePermission('pages.write'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const restored = await prisma.page.update({
    where: { id },
    data: { deletedAt: null, status: 'DRAFT' },
  });
  res.json({ data: restored });
});

adminPagesRouter.get('/:id/revisions', requirePermission('pages.read'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const revisions = await prisma.pageRevision.findMany({
    where: { pageId: id },
    orderBy: { createdAt: 'desc' },
    take: 30,
    include: { createdBy: { select: { name: true, email: true } } },
  });
  res.json({ data: revisions });
});

adminPagesRouter.post('/:id/revisions/:revId/restore', requirePermission('pages.write'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  const revId = String(req.params.revId);
  const prisma = getPrisma();
  const rev = await prisma.pageRevision.findFirst({ where: { id: revId, pageId: id } });
  if (!rev) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Revision not found' } });
    return;
  }

  const updated = await prisma.page.update({
    where: { id },
    data: {
      title: rev.title,
      draftBlocks: rev.blocks as Block[] as Prisma.InputJsonValue,
      version: { increment: 1 },
      updatedById: req.authUser?.id ?? null,
    },
  });

  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'page.revision_restore',
    resource: 'page',
    resourceId: id,
    summary: `Restored page "${updated.title}" to revision v${rev.version}`,
    ip: req.ip,
  });

  res.json({ data: updated });
});

adminPagesRouter.get('/:id/preview', requirePermission('pages.read'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const page = await prisma.page.findUnique({ where: { id } });
  if (!page) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Page not found' } });
    return;
  }
  const blocks = (page.draftBlocks ?? []) as Block[];
  const context = await resolveBlockContext(blocks);
  res.json({ data: { page: { ...page, blocks }, context } });
});

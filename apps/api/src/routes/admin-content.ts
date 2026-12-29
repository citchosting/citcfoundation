import { Router, type Router as ExpressRouter } from 'express';
import { z } from 'zod';
import { normalizeSlug, SafeUrlSchema } from '@citcf/shared';
import { getPrisma } from '../db.js';
import { recordAuditLog } from '../lib/audit.js';
import { sanitizeRichHtml } from '../lib/sanitize.js';
import { requirePermission, type RequestWithAuth } from '../middleware/auth.js';

export const adminContentRouter: ExpressRouter = Router();

// --- Categories ---
adminContentRouter.get('/categories', requirePermission('content.read'), async (_req, res) => {
  const prisma = getPrisma();
  const data = await prisma.category.findMany({ orderBy: { name: 'asc' } });
  res.json({ data });
});

adminContentRouter.post('/categories', requirePermission('content.write'), async (req, res) => {
  const parsed = z.object({ name: z.string().min(1).max(80) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Name required' } });
    return;
  }
  const slug = normalizeSlug(parsed.data.name);
  const prisma = getPrisma();
  const cat = await prisma.category.upsert({
    where: { slug },
    update: { name: parsed.data.name.trim() },
    create: { name: parsed.data.name.trim(), slug },
  });
  res.status(201).json({ data: cat });
});

// --- Programs ---
adminContentRouter.get('/programs', requirePermission('content.read'), async (_req, res) => {
  const prisma = getPrisma();
  const data = await prisma.program.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
  });
  res.json({ data });
});

adminContentRouter.post('/programs', requirePermission('content.write'), async (req: RequestWithAuth, res) => {
  const schema = z.object({
    title: z.string().min(1).max(160),
    slug: z.string().optional(),
    summary: z.string().max(500).default(''),
    body: z.string().default(''),
    coverMediaId: z.string().nullable().optional(),
    sortOrder: z.number().int().default(0),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid program' } });
    return;
  }
  const slug = normalizeSlug(parsed.data.slug || parsed.data.title);
  const prisma = getPrisma();
  const created = await prisma.program.create({
    data: {
      title: parsed.data.title.trim(),
      slug,
      summary: parsed.data.summary,
      body: sanitizeRichHtml(parsed.data.body),
      coverMediaId: parsed.data.coverMediaId ?? null,
      sortOrder: parsed.data.sortOrder,
    },
  });
  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'program.create',
    resource: 'program',
    resourceId: created.id,
    summary: `Created program "${created.title}"`,
    ip: req.ip,
  });
  res.status(201).json({ data: created });
});

adminContentRouter.post('/programs/:id/publish', requirePermission('content.publish'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const updated = await prisma.program.update({
    where: { id },
    data: { status: 'PUBLISHED', publishedAt: new Date() },
  });
  res.json({ data: updated });
});

adminContentRouter.delete('/programs/:id', requirePermission('content.delete'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  await prisma.program.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } });
  res.json({ data: { ok: true } });
});

// --- Posts (News & Stories) ---
adminContentRouter.get('/posts', requirePermission('content.read'), async (_req, res) => {
  const prisma = getPrisma();
  const data = await prisma.post.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: 'desc' },
    include: { category: true },
  });
  res.json({ data });
});

adminContentRouter.post('/posts', requirePermission('content.write'), async (req: RequestWithAuth, res) => {
  const schema = z.object({
    title: z.string().min(1).max(160),
    slug: z.string().optional(),
    excerpt: z.string().max(500).default(''),
    body: z.string().default(''),
    categoryId: z.string().nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid post' } });
    return;
  }
  const slug = normalizeSlug(parsed.data.slug || parsed.data.title);
  const prisma = getPrisma();
  const created = await prisma.post.create({
    data: {
      title: parsed.data.title.trim(),
      slug,
      excerpt: parsed.data.excerpt,
      body: sanitizeRichHtml(parsed.data.body),
      categoryId: parsed.data.categoryId ?? null,
      authorId: req.authUser?.id ?? null,
    },
  });
  res.status(201).json({ data: created });
});

adminContentRouter.post('/posts/:id/publish', requirePermission('content.publish'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const updated = await prisma.post.update({
    where: { id },
    data: { status: 'PUBLISHED', publishedAt: new Date() },
  });
  res.json({ data: updated });
});

adminContentRouter.delete('/posts/:id', requirePermission('content.delete'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  await prisma.post.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } });
  res.json({ data: { ok: true } });
});

// --- Events ---
adminContentRouter.get('/events', requirePermission('content.read'), async (_req, res) => {
  const prisma = getPrisma();
  const data = await prisma.event.findMany({
    where: { deletedAt: null },
    orderBy: { startAt: 'desc' },
  });
  res.json({ data });
});

adminContentRouter.post('/events', requirePermission('content.write'), async (req, res) => {
  const schema = z.object({
    title: z.string().min(1).max(160),
    slug: z.string().optional(),
    summary: z.string().max(500).default(''),
    venue: z.string().max(200).default(''),
    startAt: z.string().datetime(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid event' } });
    return;
  }
  const slug = normalizeSlug(parsed.data.slug || `${parsed.data.title}-${Date.now().toString(36)}`);
  const prisma = getPrisma();
  const created = await prisma.event.create({
    data: {
      title: parsed.data.title.trim(),
      slug,
      summary: parsed.data.summary,
      venue: parsed.data.venue,
      startAt: new Date(parsed.data.startAt),
    },
  });
  res.status(201).json({ data: created });
});

adminContentRouter.post('/events/:id/publish', requirePermission('content.publish'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const updated = await prisma.event.update({
    where: { id },
    data: { status: 'PUBLISHED', publishedAt: new Date() },
  });
  res.json({ data: updated });
});

adminContentRouter.delete('/events/:id', requirePermission('content.delete'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  await prisma.event.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } });
  res.json({ data: { ok: true } });
});

// --- Team & Trustees ---
adminContentRouter.get('/team', requirePermission('content.read'), async (_req, res) => {
  const prisma = getPrisma();
  const data = await prisma.teamMember.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
  });
  res.json({ data });
});

adminContentRouter.post('/team', requirePermission('content.write'), async (req, res) => {
  const schema = z.object({
    name: z.string().min(1).max(120),
    roleTitle: z.string().min(1).max(120),
    group: z.enum(['TEAM', 'TRUSTEE']).default('TEAM'),
    bio: z.string().max(1000).default(''),
    sortOrder: z.number().int().default(0),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid team member' } });
    return;
  }
  const prisma = getPrisma();
  const created = await prisma.teamMember.create({ data: parsed.data });
  res.status(201).json({ data: created });
});

adminContentRouter.post('/team/:id/publish', requirePermission('content.publish'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const updated = await prisma.teamMember.update({ where: { id }, data: { status: 'PUBLISHED' } });
  res.json({ data: updated });
});

adminContentRouter.delete('/team/:id', requirePermission('content.delete'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  await prisma.teamMember.update({ where: { id }, data: { deletedAt: new Date() } });
  res.json({ data: { ok: true } });
});

// --- Testimonials ---
adminContentRouter.get('/testimonials', requirePermission('content.read'), async (_req, res) => {
  const prisma = getPrisma();
  const data = await prisma.testimonial.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
  });
  res.json({ data });
});

adminContentRouter.post('/testimonials', requirePermission('content.write'), async (req, res) => {
  const schema = z.object({
    quote: z.string().min(1).max(800),
    authorName: z.string().min(1).max(120),
    authorRole: z.string().max(120).default(''),
    consentOnFile: z.boolean().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid testimonial' } });
    return;
  }
  const prisma = getPrisma();
  const created = await prisma.testimonial.create({ data: parsed.data });
  res.status(201).json({ data: created });
});

adminContentRouter.post('/testimonials/:id/publish', requirePermission('content.publish'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const updated = await prisma.testimonial.update({ where: { id }, data: { status: 'PUBLISHED' } });
  res.json({ data: updated });
});

adminContentRouter.delete('/testimonials/:id', requirePermission('content.delete'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  await prisma.testimonial.update({ where: { id }, data: { deletedAt: new Date() } });
  res.json({ data: { ok: true } });
});

// --- Partners ---
adminContentRouter.get('/partners', requirePermission('content.read'), async (_req, res) => {
  const prisma = getPrisma();
  const data = await prisma.partner.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
  });
  res.json({ data });
});

adminContentRouter.post('/partners', requirePermission('content.write'), async (req, res) => {
  const schema = z.object({
    name: z.string().min(1).max(120),
    websiteUrl: SafeUrlSchema.nullable().optional(),
    logoMediaId: z.string().nullable().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid partner' } });
    return;
  }
  const prisma = getPrisma();
  const created = await prisma.partner.create({ data: parsed.data });
  res.status(201).json({ data: created });
});

adminContentRouter.post('/partners/:id/publish', requirePermission('content.publish'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const updated = await prisma.partner.update({ where: { id }, data: { status: 'PUBLISHED' } });
  res.json({ data: updated });
});

adminContentRouter.delete('/partners/:id', requirePermission('content.delete'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  await prisma.partner.update({ where: { id }, data: { deletedAt: new Date() } });
  res.json({ data: { ok: true } });
});

// --- Documents ---
adminContentRouter.get('/documents', requirePermission('content.read'), async (_req, res) => {
  const prisma = getPrisma();
  const data = await prisma.document.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    include: { media: { select: { originalName: true, variants: true } } },
  });
  res.json({ data });
});

adminContentRouter.post('/documents', requirePermission('content.write'), async (req, res) => {
  const schema = z.object({
    title: z.string().min(1).max(160),
    category: z.enum(['ANNUAL_REPORT', 'CERTIFICATE', 'POLICY', 'OTHER']).default('OTHER'),
    fiscalYear: z.string().max(20).nullable().optional(),
    mediaId: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid document' } });
    return;
  }
  const prisma = getPrisma();
  const created = await prisma.document.create({ data: parsed.data });
  res.status(201).json({ data: created });
});

adminContentRouter.post('/documents/:id/publish', requirePermission('content.publish'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const updated = await prisma.document.update({
    where: { id },
    data: { status: 'PUBLISHED', publishedAt: new Date() },
  });
  res.json({ data: updated });
});

adminContentRouter.delete('/documents/:id', requirePermission('content.delete'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  await prisma.document.update({ where: { id }, data: { deletedAt: new Date() } });
  res.json({ data: { ok: true } });
});

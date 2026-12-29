import { Router, type Router as ExpressRouter } from 'express';
import { z } from 'zod';
import { normalizeSlug } from '@citcf/shared';
import type { Prisma } from '../../../../generated/prisma/client.js';
import { getPrisma } from '../db.js';
import { recordAuditLog } from '../lib/audit.js';
import { sanitizeRichHtml } from '../lib/sanitize.js';
import { requirePermission, type RequestWithAuth } from '../middleware/auth.js';

export const adminCampaignsRouter: ExpressRouter = Router();

const CampaignSchema = z.object({
  title: z.string().min(1).max(160),
  slug: z.string().max(180).optional(),
  summary: z.string().max(500).default(''),
  body: z.string().default(''),
  coverMediaId: z.string().nullable().optional(),
  suggestedAmounts: z.array(z.number().int().positive().max(10000000)).max(8).default([500, 1000, 2500, 5000]),
  allowCustomAmount: z.boolean().default(true),
  startDate: z.string().datetime().nullable().optional(),
  endDate: z.string().datetime().nullable().optional(),
  sortOrder: z.number().int().default(0),
});

adminCampaignsRouter.get('/', requirePermission('content.read'), async (_req, res) => {
  const prisma = getPrisma();
  const data = await prisma.campaign.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    include: { coverMedia: { select: { id: true, variants: true, altText: true } } },
  });
  res.json({ data });
});

adminCampaignsRouter.post('/', requirePermission('content.write'), async (req: RequestWithAuth, res) => {
  const parsed = CampaignSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid campaign payload' } });
    return;
  }

  const slug = normalizeSlug(parsed.data.slug || parsed.data.title);
  if (!slug) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Slug is required' } });
    return;
  }

  const prisma = getPrisma();
  const existing = await prisma.campaign.findUnique({ where: { slug } });
  if (existing) {
    res.status(409).json({ error: { code: 'SLUG_EXISTS', message: 'Campaign slug already exists' } });
    return;
  }

  const created = await prisma.campaign.create({
    data: {
      title: parsed.data.title.trim(),
      slug,
      summary: parsed.data.summary,
      body: sanitizeRichHtml(parsed.data.body),
      coverMediaId: parsed.data.coverMediaId ?? null,
      suggestedAmounts: parsed.data.suggestedAmounts as Prisma.InputJsonValue,
      allowCustomAmount: parsed.data.allowCustomAmount,
      startDate: parsed.data.startDate ? new Date(parsed.data.startDate) : null,
      endDate: parsed.data.endDate ? new Date(parsed.data.endDate) : null,
      sortOrder: parsed.data.sortOrder,
    },
  });

  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'campaign.create',
    resource: 'campaign',
    resourceId: created.id,
    summary: `Created campaign "${created.title}"`,
    ip: req.ip,
  });

  res.status(201).json({ data: created });
});

adminCampaignsRouter.patch('/:id', requirePermission('content.write'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  const parsed = CampaignSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid campaign update' } });
    return;
  }

  const prisma = getPrisma();
  const updated = await prisma.campaign.update({
    where: { id },
    data: {
      title: parsed.data.title?.trim(),
      slug: parsed.data.slug ? normalizeSlug(parsed.data.slug) : undefined,
      summary: parsed.data.summary,
      body: parsed.data.body !== undefined ? sanitizeRichHtml(parsed.data.body) : undefined,
      coverMediaId: parsed.data.coverMediaId,
      suggestedAmounts: parsed.data.suggestedAmounts as Prisma.InputJsonValue | undefined,
      allowCustomAmount: parsed.data.allowCustomAmount,
      startDate:
        parsed.data.startDate !== undefined
          ? parsed.data.startDate
            ? new Date(parsed.data.startDate)
            : null
          : undefined,
      endDate:
        parsed.data.endDate !== undefined
          ? parsed.data.endDate
            ? new Date(parsed.data.endDate)
            : null
          : undefined,
      sortOrder: parsed.data.sortOrder,
    },
  });

  res.json({ data: updated });
});

adminCampaignsRouter.post('/:id/publish', requirePermission('content.publish'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const updated = await prisma.campaign.update({
    where: { id },
    data: { status: 'PUBLISHED', publishedAt: new Date() },
  });
  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'campaign.publish',
    resource: 'campaign',
    resourceId: id,
    summary: `Published campaign "${updated.title}"`,
    ip: req.ip,
  });
  res.json({ data: updated });
});

adminCampaignsRouter.post('/:id/unpublish', requirePermission('content.publish'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const updated = await prisma.campaign.update({
    where: { id },
    data: { status: 'DRAFT' },
  });
  res.json({ data: updated });
});

adminCampaignsRouter.delete('/:id', requirePermission('content.delete'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  await prisma.campaign.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } });
  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'campaign.delete',
    resource: 'campaign',
    resourceId: id,
    summary: `Deleted campaign ${id}`,
    ip: req.ip,
  });
  res.json({ data: { ok: true } });
});

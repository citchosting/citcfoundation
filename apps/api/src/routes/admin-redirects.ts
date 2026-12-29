import { Router, type Router as ExpressRouter } from 'express';
import { z } from 'zod';
import { SafeUrlSchema } from '@citcf/shared';
import { getPrisma } from '../db.js';
import { recordAuditLog } from '../lib/audit.js';
import { requirePermission, type RequestWithAuth } from '../middleware/auth.js';

export const adminRedirectsRouter: ExpressRouter = Router();

const CreateRedirectSchema = z.object({
  fromPath: z.string().min(1).max(300).startsWith('/'),
  toPath: SafeUrlSchema,
  statusCode: z.union([z.literal(301), z.literal(302)]).default(301),
});

adminRedirectsRouter.get('/', requirePermission('redirects.read'), async (_req, res) => {
  const prisma = getPrisma();
  const list = await prisma.redirect.findMany({ orderBy: { createdAt: 'desc' } });
  res.json({ data: list });
});

adminRedirectsRouter.post('/', requirePermission('redirects.write'), async (req: RequestWithAuth, res) => {
  const parsed = CreateRedirectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid redirect' } });
    return;
  }

  const prisma = getPrisma();
  const item = await prisma.redirect.upsert({
    where: { fromPath: parsed.data.fromPath },
    update: { toPath: parsed.data.toPath, statusCode: parsed.data.statusCode, isActive: true },
    create: {
      fromPath: parsed.data.fromPath,
      toPath: parsed.data.toPath,
      statusCode: parsed.data.statusCode,
      isActive: true,
    },
  });

  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'redirect.upsert',
    resource: 'redirect',
    resourceId: item.id,
    summary: `Redirect ${item.fromPath} -> ${item.toPath} (${item.statusCode})`,
    ip: req.ip,
  });

  res.status(201).json({ data: item });
});

adminRedirectsRouter.delete('/:id', requirePermission('redirects.write'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  await prisma.redirect.delete({ where: { id } });
  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'redirect.delete',
    resource: 'redirect',
    resourceId: id,
    summary: `Deleted redirect ${id}`,
    ip: req.ip,
  });
  res.json({ data: { ok: true } });
});

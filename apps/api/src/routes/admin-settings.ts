import { Router, type Router as ExpressRouter } from 'express';
import { z } from 'zod';
import { hasPermission } from '@citcf/shared';
import type { Prisma } from '../../../../generated/prisma/client.js';
import { getPrisma } from '../db.js';
import { recordAuditLog } from '../lib/audit.js';
import { sendMail } from '../lib/mail.js';
import { requirePermission, type RequestWithAuth } from '../middleware/auth.js';

export const adminSettingsRouter: ExpressRouter = Router();

const ALLOWED_KEYS = new Set(['site', 'header', 'footer', 'theme', 'seo', 'donate', 'maintenance']);

adminSettingsRouter.get('/', requirePermission('settings.read'), async (_req, res) => {
  const prisma = getPrisma();
  const rows = await prisma.setting.findMany();
  const map: Record<string, unknown> = {};
  for (const r of rows) map[r.key] = r.value;
  res.json({ data: map });
});

adminSettingsRouter.patch('/:key', async (req: RequestWithAuth, res) => {
  const key = String(req.params.key);
  if (!ALLOWED_KEYS.has(key)) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Unknown settings group' } });
    return;
  }

  const requiredPerm = key === 'donate' ? 'donate.write' : 'settings.write';
  if (!req.authUser || !hasPermission(req.authUser.role, requiredPerm)) {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient permissions' } });
    return;
  }

  const parsed = z.record(z.string(), z.unknown()).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Settings must be an object' } });
    return;
  }

  const prisma = getPrisma();
  const existing = await prisma.setting.findUnique({ where: { key } });
  const updated = await prisma.setting.upsert({
    where: { key },
    update: {
      value: parsed.data as Prisma.InputJsonValue,
      updatedById: req.authUser.id,
    },
    create: {
      key,
      value: parsed.data as Prisma.InputJsonValue,
      updatedById: req.authUser.id,
    },
  });

  await recordAuditLog({
    userId: req.authUser.id,
    action: `settings.${key}.update`,
    resource: 'setting',
    resourceId: key,
    summary: `Updated "${key}" settings`,
    before: existing?.value,
    after: updated.value,
    ip: req.ip,
  });

  res.json({ data: updated.value });
});

adminSettingsRouter.post('/smtp-test', requirePermission('settings.write'), async (req: RequestWithAuth, res) => {
  const schema = z.object({ to: z.string().email() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid recipient email required' } });
    return;
  }

  try {
    await sendMail({
      to: parsed.data.to,
      subject: 'CITC Foundation — SMTP Test',
      text: `SMTP test triggered by ${req.authUser?.email ?? 'admin'} at ${new Date().toISOString()}`,
    });
    res.json({ data: { ok: true } });
  } catch (err) {
    res.status(502).json({
      error: {
        code: 'SMTP_ERROR',
        message: err instanceof Error ? err.message : 'SMTP delivery failed',
      },
    });
  }
});

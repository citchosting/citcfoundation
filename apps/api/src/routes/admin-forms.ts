import { Router, type Router as ExpressRouter } from 'express';
import { z } from 'zod';
import { normalizeSlug } from '@citcf/shared';
import type { Prisma } from '../../../../generated/prisma/client.js';
import { getPrisma } from '../db.js';
import { recordAuditLog } from '../lib/audit.js';
import { requirePermission, type RequestWithAuth } from '../middleware/auth.js';

export const adminFormsRouter: ExpressRouter = Router();

const FieldSchema = z.object({
  name: z.string().min(1).max(60),
  label: z.string().min(1).max(120),
  type: z.enum(['text', 'email', 'tel', 'textarea']),
  required: z.boolean().default(false),
});

export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Prevent CSV formula injection (=, +, -, @, tab, CR)
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

adminFormsRouter.get('/', requirePermission('forms.read'), async (_req, res) => {
  const prisma = getPrisma();
  const forms = await prisma.form.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: 'asc' },
    include: { _count: { select: { submissions: true } } },
  });
  res.json({ data: forms });
});

adminFormsRouter.post('/', requirePermission('forms.write'), async (req: RequestWithAuth, res) => {
  const schema = z.object({
    key: z.string().min(1).max(60),
    title: z.string().min(1).max(160),
    description: z.string().max(500).default(''),
    fields: z.array(FieldSchema).min(1).max(20),
    notifyEmail: z.string().email().nullable().optional(),
    consentText: z.string().max(500).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid form definition' } });
    return;
  }

  const key = normalizeSlug(parsed.data.key);
  const prisma = getPrisma();
  const form = await prisma.form.create({
    data: {
      key,
      title: parsed.data.title.trim(),
      description: parsed.data.description,
      fields: parsed.data.fields as Prisma.InputJsonValue,
      notifyEmail: parsed.data.notifyEmail ?? null,
      ...(parsed.data.consentText ? { consentText: parsed.data.consentText } : {}),
    },
  });

  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'form.create',
    resource: 'form',
    resourceId: form.id,
    summary: `Created form "${form.title}" (${form.key})`,
    ip: req.ip,
  });

  res.status(201).json({ data: form });
});

adminFormsRouter.get('/:id/submissions', requirePermission('forms.read'), async (req, res) => {
  const formId = String(req.params.id);
  const prisma = getPrisma();
  const items = await prisma.formSubmission.findMany({
    where: { formId, deletedAt: null },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  res.json({ data: items });
});

adminFormsRouter.patch('/submissions/:subId', requirePermission('forms.write'), async (req, res) => {
  const subId = String(req.params.subId);
  const parsed = z
    .object({ isRead: z.boolean().optional(), notes: z.string().max(2000).optional() })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid update' } });
    return;
  }
  const prisma = getPrisma();
  const updated = await prisma.formSubmission.update({
    where: { id: subId },
    data: parsed.data,
  });
  res.json({ data: updated });
});

adminFormsRouter.delete('/submissions/:subId', requirePermission('forms.delete'), async (req, res) => {
  const subId = String(req.params.subId);
  const prisma = getPrisma();
  await prisma.formSubmission.update({ where: { id: subId }, data: { deletedAt: new Date() } });
  res.json({ data: { ok: true } });
});

adminFormsRouter.get('/:id/submissions/export.csv', requirePermission('forms.read'), async (req, res) => {
  const formId = String(req.params.id);
  const prisma = getPrisma();
  const form = await prisma.form.findUnique({ where: { id: formId } });
  if (!form) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Form not found' } });
    return;
  }
  const fields = (form.fields as Array<{ name: string; label: string }>) ?? [];
  const rows = await prisma.formSubmission.findMany({
    where: { formId, deletedAt: null },
    orderBy: { createdAt: 'desc' },
  });

  const header = ['Submitted At', ...fields.map((f) => f.label), 'Read', 'Notes'];
  const lines = [header.map(escapeCsvCell).join(',')];

  for (const r of rows) {
    const data = (r.data ?? {}) as Record<string, unknown>;
    const cells = [
      r.createdAt.toISOString(),
      ...fields.map((f) => data[f.name] ?? ''),
      r.isRead ? 'Yes' : 'No',
      r.notes,
    ];
    lines.push(cells.map(escapeCsvCell).join(','));
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${form.key}-submissions.csv"`);
  res.send(lines.join('\r\n'));
});

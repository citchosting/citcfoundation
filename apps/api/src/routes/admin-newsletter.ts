import { Router, type Router as ExpressRouter } from 'express';
import { z } from 'zod';
import { getPrisma } from '../db.js';
import { requirePermission } from '../middleware/auth.js';
import { escapeCsvCell } from './admin-forms.js';

export const adminNewsletterRouter: ExpressRouter = Router();

adminNewsletterRouter.get('/', requirePermission('forms.read'), async (_req, res) => {
  const prisma = getPrisma();
  const data = await prisma.newsletterSubscriber.findMany({
    where: { deletedAt: null },
    orderBy: { subscribedAt: 'desc' },
    take: 500,
  });
  res.json({ data });
});

adminNewsletterRouter.post('/', requirePermission('forms.write'), async (req, res) => {
  const parsed = z.object({ email: z.string().trim().email().max(180) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid email is required' } });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  const prisma = getPrisma();
  const existing = await prisma.newsletterSubscriber.findUnique({ where: { email } });
  if (existing && !existing.deletedAt) {
    res.status(409).json({ error: { code: 'ALREADY_SUBSCRIBED', message: 'Email is already subscribed' } });
    return;
  }
  const sub = existing
    ? await prisma.newsletterSubscriber.update({
        where: { id: existing.id },
        data: { deletedAt: null, subscribedAt: new Date(), consentText: 'Added manually by admin' },
      })
    : await prisma.newsletterSubscriber.create({
        data: { email, consentText: 'Added manually by admin' },
      });
  res.status(201).json({ data: sub });
});

adminNewsletterRouter.delete('/:id', requirePermission('forms.delete'), async (req, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  await prisma.newsletterSubscriber.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
  res.json({ data: { ok: true } });
});

adminNewsletterRouter.get('/export.csv', requirePermission('forms.read'), async (_req, res) => {
  const prisma = getPrisma();
  const rows = await prisma.newsletterSubscriber.findMany({
    where: { deletedAt: null },
    orderBy: { subscribedAt: 'desc' },
  });

  const lines = [['Subscribed At', 'Email', 'Consent Text'].map(escapeCsvCell).join(',')];
  for (const r of rows) {
    lines.push(
      [r.subscribedAt.toISOString(), r.email, r.consentText].map(escapeCsvCell).join(','),
    );
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="newsletter-subscribers.csv"');
  res.send(lines.join('\r\n'));
});

import { Router, type Router as ExpressRouter } from 'express';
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

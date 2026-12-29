import { Router, type Router as ExpressRouter } from 'express';
import { getPrisma } from '../db.js';
import { requirePermission } from '../middleware/auth.js';

export const adminDashboardRouter: ExpressRouter = Router();

adminDashboardRouter.get('/', requirePermission('dashboard.read'), async (_req, res) => {
  const prisma = getPrisma();
  const [draftPages, scheduledPages, unreadSubmissions, recentChanges] = await Promise.all([
    prisma.page.count({ where: { status: 'DRAFT', deletedAt: null } }),
    prisma.page.count({ where: { status: 'SCHEDULED', deletedAt: null } }),
    prisma.formSubmission.count({ where: { isRead: false, deletedAt: null } }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { user: { select: { name: true, email: true } } },
    }),
  ]);

  res.json({
    data: {
      counts: {
        draftPages,
        scheduledPages,
        unreadSubmissions,
      },
      recentChanges,
    },
  });
});

import { Router, type Router as ExpressRouter } from 'express';
import { getPrisma } from '../db.js';
import { requirePermission } from '../middleware/auth.js';

export const adminAuditRouter: ExpressRouter = Router();

adminAuditRouter.get('/', requirePermission('audit.read'), async (req, res) => {
  const page = Math.max(1, Number(req.query.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize ?? 25)));
  const resource = typeof req.query.resource === 'string' && req.query.resource ? req.query.resource : undefined;

  const prisma = getPrisma();
  const where = resource ? { resource } : {};
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        user: { select: { id: true, email: true, name: true } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  res.json({
    data: items,
    meta: { page, pageSize, total },
  });
});

import { Router, type Router as ExpressRouter } from 'express';
import { getPrisma } from '../db.js';

export const healthRouter: ExpressRouter = Router();

healthRouter.get('/', async (_req, res) => {
  try {
    const prisma = getPrisma();
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      data: {
        status: 'ok',
        db: 'ok',
        timestamp: new Date().toISOString(),
      },
    });
  } catch {
    res.status(503).json({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database health check failed',
      },
    });
  }
});

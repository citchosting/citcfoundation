import { Router, type Router as ExpressRouter } from 'express';
import { getPrisma } from '../db.js';

export const publicCampaignsRouter: ExpressRouter = Router();

publicCampaignsRouter.get('/', async (_req, res) => {
  const prisma = getPrisma();
  const items = await prisma.campaign.findMany({
    where: { status: 'PUBLISHED', deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { publishedAt: 'desc' }],
    include: { coverMedia: { select: { variants: true, altText: true } } },
  });
  res.json({ data: items });
});

publicCampaignsRouter.get('/:slug', async (req, res) => {
  const slug = String(req.params.slug);
  const prisma = getPrisma();
  const item = await prisma.campaign.findFirst({
    where: { slug, status: 'PUBLISHED', deletedAt: null },
    include: { coverMedia: { select: { variants: true, altText: true } } },
  });
  if (!item) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Campaign not found' } });
    return;
  }
  res.json({ data: item });
});

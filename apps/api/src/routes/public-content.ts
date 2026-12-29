import { Router, type Router as ExpressRouter } from 'express';
import { getPrisma } from '../db.js';

export const publicContentRouter: ExpressRouter = Router();

publicContentRouter.get('/programs/:slug', async (req, res) => {
  const slug = String(req.params.slug);
  const prisma = getPrisma();
  const item = await prisma.program.findFirst({
    where: { slug, status: 'PUBLISHED', deletedAt: null },
    include: { coverMedia: { select: { variants: true, altText: true } } },
  });
  if (!item) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Program not found' } });
    return;
  }
  res.json({ data: item });
});

publicContentRouter.get('/posts/:slug', async (req, res) => {
  const slug = String(req.params.slug);
  const prisma = getPrisma();
  const item = await prisma.post.findFirst({
    where: { slug, status: 'PUBLISHED', deletedAt: null },
    include: {
      coverMedia: { select: { variants: true, altText: true } },
      category: { select: { name: true, slug: true } },
    },
  });
  if (!item) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Post not found' } });
    return;
  }
  res.json({ data: item });
});

publicContentRouter.get('/events/:slug', async (req, res) => {
  const slug = String(req.params.slug);
  const prisma = getPrisma();
  const item = await prisma.event.findFirst({
    where: { slug, status: 'PUBLISHED', deletedAt: null },
  });
  if (!item) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Event not found' } });
    return;
  }
  res.json({ data: item });
});

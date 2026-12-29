import { Router, type Router as ExpressRouter } from 'express';
import { getPrisma } from '../db.js';

export const publicAlbumsRouter: ExpressRouter = Router();

publicAlbumsRouter.get('/', async (req, res) => {
  const year = typeof req.query.year === 'string' && /^\d{4}$/.test(req.query.year) ? Number(req.query.year) : undefined;
  const programId = typeof req.query.programId === 'string' && req.query.programId ? req.query.programId : undefined;
  const page = Math.max(1, Number(req.query.page ?? 1));
  const pageSize = Math.min(48, Math.max(1, Number(req.query.pageSize ?? 12)));

  const prisma = getPrisma();
  const where = {
    status: 'PUBLISHED' as const,
    deletedAt: null,
    ...(programId ? { programId } : {}),
    ...(year
      ? {
          eventDate: {
            gte: new Date(Date.UTC(year, 0, 1)),
            lt: new Date(Date.UTC(year + 1, 0, 1)),
          },
        }
      : {}),
  };

  const [albums, total, programs] = await Promise.all([
    prisma.album.findMany({
      where,
      orderBy: [{ eventDate: 'desc' }, { sortOrder: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        coverMedia: { select: { variants: true, altText: true } },
        program: { select: { id: true, title: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.album.count({ where }),
    prisma.program.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { id: true, title: true },
    }),
  ]);

  res.json({
    data: { albums, programs },
    meta: { page, pageSize, total },
  });
});

publicAlbumsRouter.get('/:slug', async (req, res) => {
  const slug = String(req.params.slug);
  const prisma = getPrisma();
  const album = await prisma.album.findFirst({
    where: { slug, status: 'PUBLISHED', deletedAt: null },
    include: {
      program: { select: { id: true, title: true, slug: true } },
      items: {
        where: { media: { consentOnFile: true, deletedAt: null } },
        orderBy: { sortOrder: 'asc' },
        include: {
          media: { select: { id: true, variants: true, altText: true, caption: true, width: true, height: true } },
        },
      },
    },
  });

  if (!album) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Album not found' } });
    return;
  }

  res.json({ data: album });
});

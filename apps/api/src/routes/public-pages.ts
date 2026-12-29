import { Router, type Router as ExpressRouter } from 'express';
import { normalizeSlug, type Block } from '@citcf/shared';
import { getPrisma } from '../db.js';
import { resolveBlockContext } from '../lib/resolve-blocks.js';

export const publicPagesRouter: ExpressRouter = Router();

publicPagesRouter.get('/', async (req, res) => {
  const rawSlug = typeof req.query.slug === 'string' ? req.query.slug : '';
  const slug = normalizeSlug(rawSlug);
  const prisma = getPrisma();

  const page = !slug
    ? await prisma.page.findFirst({
        where: { isHome: true, status: 'PUBLISHED', deletedAt: null },
        include: { shareImage: true },
      })
    : await prisma.page.findFirst({
        where: { slug, status: 'PUBLISHED', deletedAt: null },
        include: { shareImage: true },
      });

  if (!page) {
    // Check redirect table
    const fromPath = `/${slug}`;
    const redirect = await prisma.redirect.findUnique({ where: { fromPath } });
    if (redirect && redirect.isActive) {
      res.json({ data: { redirect: { toPath: redirect.toPath, statusCode: redirect.statusCode } } });
      return;
    }
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Page not found' } });
    return;
  }

  const blocks = (page.publishedBlocks ?? []) as Block[];
  const context = await resolveBlockContext(blocks);

  res.json({
    data: {
      page: {
        id: page.id,
        title: page.title,
        slug: page.slug,
        template: page.template,
        seoTitle: page.seoTitle,
        seoDescription: page.seoDescription,
        noindex: page.noindex,
        shareImageUrl: ((page.shareImage?.variants ?? {}) as Record<string, string>).large ?? null,
        blocks,
      },
      context,
    },
  });
});

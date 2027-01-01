import { Router, type Router as ExpressRouter } from 'express';
import { getPrisma } from '../db.js';

export const publicSiteRouter: ExpressRouter = Router();

publicSiteRouter.get('/site-context', async (_req, res) => {
  const prisma = getPrisma();
  const [settingsRows, menus, pages, programs, albums, campaigns, posts] = await Promise.all([
    prisma.setting.findMany({
      where: { key: { in: ['site', 'header', 'footer', 'theme', 'seo', 'maintenance'] } },
    }),
    prisma.menu.findMany({
      include: { items: { orderBy: { sortOrder: 'asc' } } },
    }),
    prisma.page.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { id: true, slug: true, isHome: true },
    }),
    prisma.program.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { id: true, slug: true },
    }),
    prisma.album.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { id: true, slug: true },
    }),
    prisma.campaign.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { id: true, slug: true },
    }),
    prisma.post.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { id: true, slug: true },
    }),
  ]);

  const settings: Record<string, unknown> = {};
  for (const r of settingsRows) settings[r.key] = r.value;

  // Resolve favicon & default OG image URLs if configured
  const siteObj = (settings.site ?? {}) as Record<string, unknown>;
  const seoObj = (settings.seo ?? {}) as Record<string, unknown>;
  const mediaLookupIds = [siteObj.faviconMediaId, seoObj.defaultOgImageMediaId].filter(
    (v): v is string => typeof v === 'string' && v.length > 0,
  );
  if (mediaLookupIds.length > 0) {
    const mediaRows = await prisma.media.findMany({
      where: { id: { in: mediaLookupIds }, deletedAt: null },
      select: { id: true, variants: true },
    });
    const mediaMap = new Map(mediaRows.map((m) => [m.id, (m.variants ?? {}) as Record<string, string>]));
    if (typeof siteObj.faviconMediaId === 'string') {
      const v = mediaMap.get(siteObj.faviconMediaId);
      if (v) settings.site = { ...siteObj, faviconUrl: v.thumb || v.medium || v.large || null };
    }
    if (typeof seoObj.defaultOgImageMediaId === 'string') {
      const v = mediaMap.get(seoObj.defaultOgImageMediaId);
      if (v) settings.seo = { ...seoObj, defaultOgImageUrl: v.large || v.medium || null };
    }
  }

  const pageMap = new Map(pages.map((p) => [p.id, p.isHome ? '/' : `/${p.slug}`]));
  const programMap = new Map(programs.map((p) => [p.id, `/programs/${p.slug}`]));
  const albumMap = new Map(albums.map((a) => [a.id, `/gallery/${a.slug}`]));
  const campaignMap = new Map(campaigns.map((c) => [c.id, `/campaigns/${c.slug}`]));
  const postMap = new Map(posts.map((p) => [p.id, `/news/${p.slug}`]));

  function resolveUrl(item: {
    linkType: string;
    targetId: string | null;
    externalUrl: string | null;
  }): string | null {
    if (item.linkType === 'EXTERNAL') return item.externalUrl ?? null;
    if (!item.targetId) return null;
    if (item.linkType === 'PAGE') return pageMap.get(item.targetId) ?? null;
    if (item.linkType === 'PROGRAM') return programMap.get(item.targetId) ?? null;
    if (item.linkType === 'ALBUM') return albumMap.get(item.targetId) ?? null;
    if (item.linkType === 'CAMPAIGN') return campaignMap.get(item.targetId) ?? null;
    if (item.linkType === 'POST') return postMap.get(item.targetId) ?? null;
    return null;
  }

  const resolvedMenus: Record<
    string,
    Array<{ id: string; parentId: string | null; label: string; url: string; openInNewTab: boolean }>
  > = {};

  for (const m of menus) {
    resolvedMenus[m.key] = m.items
      .map((item) => {
        const url = resolveUrl(item);
        if (!url) return null; // hides unpublished targets
        return {
          id: item.id,
          parentId: item.parentId,
          label: item.label,
          url,
          openInNewTab: item.openInNewTab,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }

  res.json({
    data: {
      settings,
      menus: resolvedMenus,
    },
  });
});

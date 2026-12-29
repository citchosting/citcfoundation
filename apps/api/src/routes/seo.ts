import { Router, type Router as ExpressRouter } from 'express';
import { loadConfig } from '@citcf/config';
import { getPrisma } from '../db.js';

export const seoRouter: ExpressRouter = Router();

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function escapeHtmlAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function injectSeoMeta(
  html: string,
  meta: {
    title: string;
    description: string;
    canonicalUrl: string;
    ogImage?: string | null;
    noindex?: boolean;
  },
): string {
  const tags = [
    `<title>${escapeHtmlAttr(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<link rel="canonical" href="${escapeHtmlAttr(meta.canonicalUrl)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(meta.canonicalUrl)}" />`,
    meta.ogImage ? `<meta property="og:image" content="${escapeHtmlAttr(meta.ogImage)}" />` : '',
    meta.noindex ? `<meta name="robots" content="noindex,nofollow" />` : '',
  ]
    .filter(Boolean)
    .join('\n    ');

  return html
    .replace(/<title>.*?<\/title>/is, '')
    .replace(/<meta\s+name="description"[^>]*>/is, '')
    .replace('</head>', `    ${tags}\n  </head>`);
}

seoRouter.get('/robots.txt', (_req, res) => {
  const config = loadConfig();
  const baseUrl = config.APP_URL.replace(/\/+$/, '');
  res.type('text/plain').send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin/',
      'Disallow: /api/',
      `Sitemap: ${baseUrl}/sitemap.xml`,
    ].join('\n'),
  );
});

seoRouter.get('/sitemap.xml', async (_req, res) => {
  const config = loadConfig();
  const baseUrl = config.APP_URL.replace(/\/+$/, '');
  const prisma = getPrisma();

  const [pages, albums, programs, campaigns, posts] = await Promise.all([
    prisma.page.findMany({
      where: { status: 'PUBLISHED', noindex: false, deletedAt: null },
      select: { slug: true, isHome: true, updatedAt: true },
    }),
    prisma.album.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { slug: true, updatedAt: true },
    }),
    prisma.program.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { slug: true, updatedAt: true },
    }),
    prisma.campaign.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { slug: true, updatedAt: true },
    }),
    prisma.post.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { slug: true, updatedAt: true },
    }),
  ]);

  const urls: Array<{ loc: string; lastmod: string }> = [
    ...pages.map((p) => ({
      loc: p.isHome ? `${baseUrl}/` : `${baseUrl}/${p.slug}`,
      lastmod: p.updatedAt.toISOString(),
    })),
    { loc: `${baseUrl}/gallery`, lastmod: new Date().toISOString() },
    ...albums.map((a) => ({ loc: `${baseUrl}/gallery/${a.slug}`, lastmod: a.updatedAt.toISOString() })),
    ...programs.map((p) => ({ loc: `${baseUrl}/programs/${p.slug}`, lastmod: p.updatedAt.toISOString() })),
    ...campaigns.map((c) => ({ loc: `${baseUrl}/campaigns/${c.slug}`, lastmod: c.updatedAt.toISOString() })),
    ...posts.map((p) => ({ loc: `${baseUrl}/news/${p.slug}`, lastmod: p.updatedAt.toISOString() })),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${escapeXml(u.loc)}</loc><lastmod>${u.lastmod}</lastmod></url>`)
    .join('\n')}\n</urlset>`;

  res.type('application/xml').send(xml);
});

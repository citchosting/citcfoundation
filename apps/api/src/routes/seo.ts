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

seoRouter.get('/robots.txt', async (_req, res) => {
  const config = loadConfig();
  const baseUrl = config.APP_URL.replace(/\/+$/, '');
  const prisma = getPrisma();
  const seoRow = await prisma.setting.findUnique({ where: { key: 'seo' } });
  const seo = (seoRow?.value ?? {}) as Record<string, unknown>;

  if (seo.robotsMode === 'custom' && typeof seo.customRobotsTxt === 'string' && seo.customRobotsTxt.trim()) {
    res.type('text/plain').send(seo.customRobotsTxt);
    return;
  }

  if (seo.allowGoogleIndexing === false) {
    res.type('text/plain').send(['User-agent: *', 'Disallow: /'].join('\n'));
    return;
  }

  const allowAi = seo.allowAiCrawlers !== false;
  const aiDirective = allowAi ? 'Allow: /' : 'Disallow: /';
  const aiBots = ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended'];

  const lines = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /api/',
    '',
    ...aiBots.flatMap((bot) => [`User-agent: ${bot}`, aiDirective, '']),
    `Sitemap: ${baseUrl}/sitemap.xml`,
    `# AI Indexing Manifest: ${baseUrl}/llms.txt`,
  ];

  res.type('text/plain').send(lines.join('\n'));
});

seoRouter.get('/llms.txt', async (_req, res) => {
  const config = loadConfig();
  const baseUrl = config.APP_URL.replace(/\/+$/, '');
  const prisma = getPrisma();
  const [siteRow, seoRow, pages, programs, campaigns, posts] = await Promise.all([
    prisma.setting.findUnique({ where: { key: 'site' } }),
    prisma.setting.findUnique({ where: { key: 'seo' } }),
    prisma.page.findMany({
      where: { status: 'PUBLISHED', noindex: false, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
      select: { title: true, slug: true, isHome: true, seoDescription: true },
    }),
    prisma.program.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      orderBy: { sortOrder: 'asc' },
      select: { title: true, slug: true, summary: true },
    }),
    prisma.campaign.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      orderBy: { sortOrder: 'asc' },
      select: { title: true, slug: true, summary: true },
    }),
    prisma.post.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      orderBy: { publishedAt: 'desc' },
      take: 10,
      select: { title: true, slug: true, excerpt: true },
    }),
  ]);

  const site = (siteRow?.value ?? {}) as Record<string, unknown>;
  const seo = (seoRow?.value ?? {}) as Record<string, unknown>;

  if (seo.llmsMode === 'custom' && typeof seo.customLlmsTxt === 'string' && seo.customLlmsTxt.trim()) {
    res.type('text/plain; charset=utf-8').send(seo.customLlmsTxt);
    return;
  }

  if (seo.allowAiCrawlers === false) {
    res.type('text/plain; charset=utf-8').send(`# ${String(site.siteName ?? 'CITC Foundation')}\n\nAI indexing is disabled by site policy.\n`);
    return;
  }

  const lines: string[] = [
    `# ${String(site.siteName ?? 'CITC Foundation')}`,
    '',
    `> ${String(seo.defaultDescription || site.tagline || 'Official website of CITC Foundation.')}`,
    '',
    `- Website: ${baseUrl}/`,
    site.email ? `- Contact: ${String(site.email)}` : '',
    `- Sitemap: ${baseUrl}/sitemap.xml`,
    '',
    '## Pages',
    ...pages.map(
      (p) =>
        `- [${p.title}](${baseUrl}${p.isHome ? '/' : `/${p.slug}`})${p.seoDescription ? `: ${p.seoDescription}` : ''}`,
    ),
  ];

  if (programs.length > 0) {
    lines.push('', '## Programs');
    for (const p of programs) {
      lines.push(`- [${p.title}](${baseUrl}/programs/${p.slug})${p.summary ? `: ${p.summary}` : ''}`);
    }
  }

  if (campaigns.length > 0) {
    lines.push('', '## Campaigns');
    for (const c of campaigns) {
      lines.push(`- [${c.title}](${baseUrl}/campaigns/${c.slug})${c.summary ? `: ${c.summary}` : ''}`);
    }
  }

  if (posts.length > 0) {
    lines.push('', '## Recent News & Stories');
    for (const p of posts) {
      lines.push(`- [${p.title}](${baseUrl}/news/${p.slug})${p.excerpt ? `: ${p.excerpt}` : ''}`);
    }
  }

  res.type('text/plain; charset=utf-8').send(lines.filter((l) => l !== undefined).join('\n'));
});

seoRouter.get('/sitemap.xml', async (_req, res) => {
  const config = loadConfig();
  const baseUrl = config.APP_URL.replace(/\/+$/, '');
  const prisma = getPrisma();

  const [seoRow, pages, albums, programs, campaigns, posts, events] = await Promise.all([
    prisma.setting.findUnique({ where: { key: 'seo' } }),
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
    prisma.event.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { slug: true, updatedAt: true },
    }),
  ]);

  const seo = (seoRow?.value ?? {}) as Record<string, unknown>;
  const extraRaw = typeof seo.sitemapExtraUrls === 'string' ? seo.sitemapExtraUrls : '';
  const extraUrls = extraRaw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((u) => ({
      loc: u.startsWith('http') ? u : `${baseUrl}${u.startsWith('/') ? u : `/${u}`}`,
      lastmod: new Date().toISOString(),
    }));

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
    ...events.map((e) => ({ loc: `${baseUrl}/events/${e.slug}`, lastmod: e.updatedAt.toISOString() })),
    ...extraUrls,
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${escapeXml(u.loc)}</loc><lastmod>${u.lastmod}</lastmod></url>`)
    .join('\n')}\n</urlset>`;

  res.type('application/xml').send(xml);
});

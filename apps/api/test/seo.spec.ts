import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { injectSeoMeta } from '../src/routes/seo.js';

describe('SEO Meta, Robots & Sitemap', () => {
  const app = createApp();

  it('injects title, description, canonical, and OG tags cleanly', () => {
    const html = '<html><head><title>Old</title></head><body></body></html>';
    const out = injectSeoMeta(html, {
      title: 'About | CITC Foundation',
      description: 'Our story',
      canonicalUrl: 'https://citcfoundation.com/about',
      ogImage: 'https://citcfoundation.com/uploads/hero.webp',
      noindex: false,
    });
    expect(out).toContain('<title>About | CITC Foundation</title>');
    expect(out).toContain('property="og:image" content="https://citcfoundation.com/uploads/hero.webp"');
    expect(out).not.toContain('noindex');
  });

  it('serves robots.txt and sitemap.xml', async () => {
    const robots = await request(app).get('/robots.txt');
    expect(robots.status).toBe(200);
    expect(robots.text).toContain('Disallow: /admin/');
    expect(robots.text).toContain('Sitemap:');

    const sitemap = await request(app).get('/sitemap.xml');
    expect(sitemap.status).toBe(200);
    expect(sitemap.text).toContain('<urlset');
  });
});

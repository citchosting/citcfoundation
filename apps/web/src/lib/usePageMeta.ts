import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { SiteContextData } from '../components/SiteLayout.js';

function setMetaTag(attr: 'name' | 'property', key: string, content: string | undefined | null) {
  if (!content) return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setLinkTag(rel: string, href: string | undefined | null, type?: string) {
  if (!href) return;
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  if (type) el.setAttribute('type', type);
  el.setAttribute('href', href);
}

export function usePageMeta({
  title,
  description,
  noindex,
  ogImageUrl,
  isHome,
}: {
  title?: string | null;
  description?: string | null;
  noindex?: boolean;
  ogImageUrl?: string | null;
  isHome?: boolean;
}) {
  const { data } = useQuery({
    queryKey: ['public-site-context'],
    queryFn: async () => {
      const res = await fetch('/api/v1/public/site-context');
      if (!res.ok) throw new Error('Failed to load site context');
      return (await res.json()) as { data: SiteContextData };
    },
    staleTime: 30_000,
  });

  const ctx = data?.data;

  useEffect(() => {
    const siteName = ctx?.settings.site?.siteName || 'CITC Foundation';
    const seo = ctx?.settings.seo;
    const template = seo?.titleTemplate || '{title} | {siteName}';
    const cleanTitle = title?.trim();

    let resolvedTitle = seo?.defaultTitle || siteName;
    if (cleanTitle) {
      if (isHome && cleanTitle.toLowerCase() === 'home') {
        resolvedTitle = seo?.defaultTitle || siteName;
      } else {
        resolvedTitle = template.replace('{title}', cleanTitle).replace('{siteName}', siteName);
      }
    }

    document.title = resolvedTitle;

    const resolvedDesc = description?.trim() || seo?.defaultDescription || ctx?.settings.site?.tagline || '';
    setMetaTag('name', 'description', resolvedDesc);
    setMetaTag('property', 'og:title', resolvedTitle);
    setMetaTag('property', 'og:description', resolvedDesc);
    setMetaTag('property', 'og:type', 'website');
    setMetaTag('property', 'og:url', window.location.href);
    setMetaTag('property', 'og:image', ogImageUrl || seo?.defaultOgImageUrl || undefined);
    setLinkTag('canonical', `${window.location.origin}${window.location.pathname}`);

    const blockIndexing = Boolean(noindex) || seo?.allowGoogleIndexing === false;
    setMetaTag('name', 'robots', blockIndexing ? 'noindex,nofollow' : 'index,follow');

    if (seo?.googleSiteVerification) {
      setMetaTag('name', 'google-site-verification', seo.googleSiteVerification);
    }

    if (ctx?.settings.site?.faviconUrl) {
      const iconUrl = ctx.settings.site.faviconUrl;
      const iconType = iconUrl.endsWith('.webp') ? 'image/webp' : iconUrl.endsWith('.png') ? 'image/png' : undefined;
      setLinkTag('icon', iconUrl, iconType);
      setLinkTag('shortcut icon', iconUrl, iconType);
      setLinkTag('apple-touch-icon', iconUrl);
    }

    const existingLd = document.getElementById('citc-jsonld');
    if (seo?.enableJsonLd !== false) {
      const ld = {
        '@context': 'https://schema.org',
        '@type': 'NGO',
        name: siteName,
        url: window.location.origin,
        description: resolvedDesc,
        email: ctx?.settings.site?.email,
        telephone: ctx?.settings.site?.phone,
      };
      const script = existingLd ?? document.createElement('script');
      script.id = 'citc-jsonld';
      script.setAttribute('type', 'application/ld+json');
      script.textContent = JSON.stringify(ld);
      if (!existingLd) document.head.appendChild(script);
    } else if (existingLd) {
      existingLd.remove();
    }
  }, [ctx, title, description, noindex, ogImageUrl, isHome]);
}

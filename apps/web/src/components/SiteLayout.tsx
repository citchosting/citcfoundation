import { useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

export interface SiteContextData {
  settings: {
    site?: { siteName?: string; email?: string; phone?: string; address?: string };
    header?: {
      announcementEnabled?: boolean;
      announcementText?: string;
      stickyNavbar?: boolean;
      primaryCtaLabel?: string;
      primaryCtaPath?: string;
      secondaryCtaLabel?: string;
      secondaryCtaPath?: string;
    };
    footer?: {
      aboutText?: string;
      copyrightLine?: string;
      legalLinks?: Array<{ label: string; path: string }>;
    };
    theme?: Record<string, string>;
    maintenance?: { enabled?: boolean; message?: string };
  };
  menus: Record<
    string,
    Array<{ id: string; parentId: string | null; label: string; url: string; openInNewTab: boolean }>
  >;
}

export function SiteLayout({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);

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
  const theme = ctx?.settings.theme;

  useEffect(() => {
    if (!theme) return;
    const root = document.documentElement;
    for (const [k, v] of Object.entries(theme)) {
      if (v) root.style.setProperty(`--color-${k}`, v);
    }
  }, [theme]);

  if (ctx?.settings.maintenance?.enabled) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-mist)] px-6 text-center">
        <div className="max-w-md space-y-3">
          <h1 className="text-2xl font-bold text-[var(--color-ink)]">
            {ctx.settings.site?.siteName ?? 'CITC Foundation'}
          </h1>
          <p className="text-base text-[var(--color-ink)]/80">
            {ctx.settings.maintenance.message ?? 'We will be back shortly.'}
          </p>
        </div>
      </div>
    );
  }

  const headerSettings = ctx?.settings.header;
  const siteSettings = ctx?.settings.site;
  const footerSettings = ctx?.settings.footer;
  const headerItems = ctx?.menus.header ?? [];
  const topNav = headerItems.filter((i) => !i.parentId);
  const footerItems = ctx?.menus.footer ?? [];

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-white)] text-[var(--color-ink)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-[var(--color-ink)] focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>

      {headerSettings?.announcementEnabled && headerSettings.announcementText && (
        <div className="bg-[var(--color-ink)] px-4 py-2 text-center text-xs font-medium text-white">
          {headerSettings.announcementText}
        </div>
      )}

      <header
        className={`border-b border-black/10 bg-[var(--color-white)] ${
          headerSettings?.stickyNavbar ? 'sticky top-0 z-40 shadow-xs' : ''
        }`}
      >
        <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-6 px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="text-lg font-bold tracking-tight text-[var(--color-ink)]">
            {siteSettings?.siteName ?? 'CITC Foundation'}
          </Link>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Main navigation">
            {topNav.map((item) => {
              const children = headerItems.filter((c) => c.parentId === item.id);
              return (
                <div key={item.id} className="group relative">
                  <Link
                    to={item.url}
                    className="text-sm font-medium text-[var(--color-ink)] hover:text-[var(--color-leaf)]"
                  >
                    {item.label}
                  </Link>
                  {children.length > 0 && (
                    <div className="invisible absolute left-0 top-full z-30 min-w-[180px] rounded-md border border-black/10 bg-white py-2 shadow-md group-hover:visible group-focus-within:visible">
                      {children.map((child) => (
                        <Link
                          key={child.id}
                          to={child.url}
                          className="block px-4 py-2 text-sm text-[var(--color-ink)] hover:bg-[var(--color-mist)]"
                        >
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            {headerSettings?.secondaryCtaLabel && headerSettings.secondaryCtaPath && (
              <Link
                to={headerSettings.secondaryCtaPath}
                className="rounded-md border border-[var(--color-leaf)] px-3.5 py-2 text-sm font-semibold text-[var(--color-leaf)] hover:bg-[var(--color-mist)]"
              >
                {headerSettings.secondaryCtaLabel}
              </Link>
            )}
            {headerSettings?.primaryCtaLabel && headerSettings.primaryCtaPath && (
              <Link
                to={headerSettings.primaryCtaPath}
                className="rounded-md bg-[var(--color-marigold)] px-4 py-2 text-sm font-semibold text-[var(--color-ink)] hover:opacity-90"
              >
                {headerSettings.primaryCtaLabel}
              </Link>
            )}
          </div>

          <button
            type="button"
            className="rounded-md border border-black/15 p-2 md:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-black/10 bg-white px-6 py-4 md:hidden">
            <nav className="flex flex-col gap-3" aria-label="Mobile navigation">
              {topNav.map((item) => (
                <Link
                  key={item.id}
                  to={item.url}
                  onClick={() => setMobileOpen(false)}
                  className="text-sm font-medium text-[var(--color-ink)]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        )}
      </header>

      <div id="main-content" className="flex-1">
        {children}
      </div>

      <footer className="bg-[var(--color-ink)] text-white">
        <div className="mx-auto grid w-full max-w-[1200px] gap-8 px-4 py-12 sm:px-6 md:grid-cols-3 lg:px-8">
          <div>
            <p className="text-base font-bold">{siteSettings?.siteName ?? 'CITC Foundation'}</p>
            {footerSettings?.aboutText && (
              <p className="mt-3 text-sm text-white/80">{footerSettings.aboutText}</p>
            )}
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-white/70">Links</p>
            <ul className="mt-3 space-y-2 text-sm">
              {footerItems.map((item) => (
                <li key={item.id}>
                  <Link to={item.url} className="text-white/85 hover:underline">
                    {item.label}
                  </Link>
                </li>
              ))}
              {footerSettings?.legalLinks?.map((l) => (
                <li key={l.path}>
                  <Link to={l.path} className="text-white/85 hover:underline">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="text-sm text-white/80 space-y-1">
            <p className="font-semibold uppercase tracking-wider text-white/70">Contact</p>
            {siteSettings?.email && <p className="mt-3">{siteSettings.email}</p>}
            {siteSettings?.phone && <p>{siteSettings.phone}</p>}
            {siteSettings?.address && <p>{siteSettings.address}</p>}
          </div>
        </div>
        <div className="border-t border-white/10 px-6 py-4 text-center text-xs text-white/70">
          {footerSettings?.copyrightLine ?? '© CITC Foundation. All rights reserved.'}
        </div>
      </footer>
    </div>
  );
}

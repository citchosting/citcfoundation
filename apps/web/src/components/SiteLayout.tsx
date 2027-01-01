import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

export interface SiteContextData {
  settings: {
    site?: { siteName?: string; tagline?: string; email?: string; phone?: string; address?: string; faviconUrl?: string | null };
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
      wordmark?: string;
      aboutText?: string;
      copyrightLine?: string;
      legalLinks?: Array<{ label: string; path: string }>;
    };
    theme?: Record<string, string>;
    seo?: {
      defaultTitle?: string;
      titleTemplate?: string;
      defaultDescription?: string;
      defaultOgImageUrl?: string | null;
      allowGoogleIndexing?: boolean;
      googleSiteVerification?: string;
      enableJsonLd?: boolean;
    };
    maintenance?: { enabled?: boolean; message?: string };
  };
  menus: Record<
    string,
    Array<{ id: string; parentId: string | null; label: string; url: string; openInNewTab: boolean }>
  >;
}

function FooterNewsletter() {
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<'idle' | 'submitting' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!consent) {
      setStatus('error');
      setMessage('Please confirm consent to subscribe.');
      return;
    }
    setStatus('submitting');
    setMessage('');
    try {
      const res = await fetch('/api/v1/public/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, consent: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || 'Subscription failed');
      setStatus('done');
      setEmail('');
      setMessage('Thank you for subscribing.');
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Subscription failed');
    }
  };

  return (
    <div>
      <p className="text-sm font-extrabold text-white">Join Our Newsletter</p>
      {status === 'done' ? (
        <p className="mt-3 text-xs font-medium text-emerald-300">{message}</p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-3 space-y-2.5">
          <div className="flex overflow-hidden rounded-md bg-white p-1">
            <label htmlFor="footer-newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="footer-newsletter-email"
              type="email"
              required
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-w-0 flex-1 bg-transparent px-3 py-1.5 text-xs text-[var(--color-primary)] placeholder:text-[var(--color-primary)]/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={status === 'submitting'}
              className="rounded bg-[var(--color-primary)] px-4 py-1.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
            >
              {status === 'submitting' ? '...' : 'Subscribe'}
            </button>
          </div>
          <label className="flex items-start gap-2 text-[11px] text-white/80">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5"
            />
            <span>I agree to receive occasional updates from CITC Foundation.</span>
          </label>
          {status === 'error' && message && <p className="text-xs text-red-300">{message}</p>}
        </form>
      )}
    </div>
  );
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
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-cream)] px-6 text-center">
        <div className="max-w-md space-y-3">
          <h1 className="text-2xl font-bold text-[var(--color-primary)]">
            {ctx.settings.site?.siteName ?? 'CITC Foundation'}
          </h1>
          <p className="text-base text-[var(--color-primary)]/80">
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
  const colSize = Math.max(1, Math.ceil(footerItems.length / 3));
  const footerCols = [
    footerItems.slice(0, colSize),
    footerItems.slice(colSize, colSize * 2),
    footerItems.slice(colSize * 2),
  ];

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[var(--color-cream)] text-[var(--color-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-[var(--color-primary)] focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>

      {headerSettings?.announcementEnabled && headerSettings.announcementText && (
        <div className="bg-[var(--color-primary)] px-4 py-2 text-center text-xs font-medium text-white">
          {headerSettings.announcementText}
        </div>
      )}

      <header
        className={`border-b border-black/10 bg-[var(--color-cream)] ${
          headerSettings?.stickyNavbar ? 'sticky top-0 z-40 shadow-xs' : ''
        }`}
      >
        <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-6 px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="text-lg font-extrabold tracking-tight text-[var(--color-primary)]">
            {siteSettings?.siteName ?? 'CITC Foundation'}
          </Link>

          <nav className="hidden items-center gap-5 lg:flex" aria-label="Main navigation">
            {topNav.map((item) => {
              const children = headerItems.filter((c) => c.parentId === item.id);
              return (
                <div key={item.id} className="group relative">
                  <Link
                    to={item.url}
                    className="whitespace-nowrap text-sm font-medium text-[var(--color-primary)] hover:opacity-75"
                  >
                    {item.label}
                  </Link>
                  {children.length > 0 && (
                    <div className="invisible absolute left-0 top-full z-30 min-w-[180px] rounded-md border border-black/10 bg-white py-2 shadow-md group-hover:visible group-focus-within:visible">
                      {children.map((child) => (
                        <Link
                          key={child.id}
                          to={child.url}
                          className="block px-4 py-2 text-sm text-[var(--color-primary)] hover:bg-[var(--color-cream)]"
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

          <div className="hidden items-center gap-3 lg:flex">
            {headerSettings?.secondaryCtaLabel && headerSettings.secondaryCtaPath && (
              <Link
                to={headerSettings.secondaryCtaPath}
                className="rounded-md border border-[var(--color-primary)] px-3.5 py-2 text-sm font-semibold text-[var(--color-primary)] hover:bg-black/5"
              >
                {headerSettings.secondaryCtaLabel}
              </Link>
            )}
            {headerSettings?.primaryCtaLabel && headerSettings.primaryCtaPath && (
              <Link
                to={headerSettings.primaryCtaPath}
                className="rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
              >
                {headerSettings.primaryCtaLabel}
              </Link>
            )}
          </div>

          <button
            type="button"
            className="rounded-md border border-black/15 p-2 lg:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-black/10 bg-[var(--color-cream)] px-6 py-4 lg:hidden">
            <nav className="flex flex-col gap-3" aria-label="Mobile navigation">
              {topNav.map((item) => (
                <Link
                  key={item.id}
                  to={item.url}
                  onClick={() => setMobileOpen(false)}
                  className="text-sm font-medium text-[var(--color-primary)]"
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

      <footer className="border-t border-white/15 bg-[var(--color-primary)] text-white">
        <div className="mx-auto w-full max-w-[1200px] px-4 pt-10 pb-8 sm:px-6 lg:px-8">
          {(() => {
            const wordmark = (footerSettings?.wordmark ?? 'CITC').trim() || 'CITC';
            const vw = Math.max(3.2, Math.min(11, Math.round((86 / Math.max(4, wordmark.length)) * 10) / 10));
            return (
              <div
                aria-hidden="true"
                className={`select-none whitespace-nowrap overflow-hidden text-center font-extrabold uppercase text-white/10 ${
                  wordmark.length > 10 ? 'tracking-[0.12em]' : 'tracking-[0.22em]'
                }`}
                style={{ fontSize: `clamp(1.125rem, ${vw}vw, 5.5rem)`, lineHeight: 1.05 }}
              >
                {wordmark}
              </div>
            );
          })()}

          <div className="mt-8 grid gap-8 md:grid-cols-5">
            {footerCols.map((col, idx) => (
              <div key={idx}>
                <p className="text-xs font-extrabold uppercase tracking-wider text-white">
                  {idx === 0 ? 'Programs' : idx === 1 ? 'Get Involved' : 'About'}
                </p>
                <ul className="mt-3 space-y-2 text-xs text-white/85">
                  {col.map((item) => (
                    <li key={item.id}>
                      <Link to={item.url} className="hover:text-white hover:underline">
                        {item.label}
                      </Link>
                    </li>
                  ))}
                  {idx === 2 &&
                    footerSettings?.legalLinks?.map((l) => (
                      <li key={l.path}>
                        <Link to={l.path} className="hover:text-white hover:underline">
                          {l.label}
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
            ))}

            <div className="md:col-span-2 space-y-6">
              <FooterNewsletter />
              <div className="text-xs text-white/80 space-y-1">
                {footerSettings?.aboutText && <p>{footerSettings.aboutText}</p>}
                {siteSettings?.email && <p>{siteSettings.email}</p>}
                {siteSettings?.phone && <p>{siteSettings.phone}</p>}
                {siteSettings?.address && <p>{siteSettings.address}</p>}
              </div>
            </div>
          </div>

          <div className="mt-10 border-t border-white/15 pt-5 text-center text-xs text-white/75">
            {footerSettings?.copyrightLine ?? '© CITC Foundation. All rights reserved.'}
          </div>
        </div>
      </footer>
    </div>
  );
}

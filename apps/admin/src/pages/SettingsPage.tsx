import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hasPermission } from '@citcf/shared';
import { apiFetch } from '../lib/api.js';
import { useAuth } from '../contexts/AuthContext.js';
import { MediaPickerField } from '../components/editor/MediaPickerModal.js';

type SettingsTab = 'site' | 'navigation' | 'theme' | 'seo' | 'donate' | 'redirects' | 'system';

const TABS: Array<{ key: SettingsTab; label: string }> = [
  { key: 'site', label: 'Site & Branding' },
  { key: 'navigation', label: 'Header & Footer' },
  { key: 'theme', label: 'Theme & Colors' },
  { key: 'seo', label: 'SEO, Google & AI Indexing' },
  { key: 'donate', label: 'Donate & UPI' },
  { key: 'redirects', label: 'Redirects' },
  { key: 'system', label: 'Maintenance & Email' },
];

function hexToRgb(hex: string): [number, number, number] | null {
  const m = hex.trim().match(/^#([0-9a-f]{6})$/i);
  if (!m?.[1]) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * (rs ?? 0) + 0.7152 * (gs ?? 0) + 0.0722 * (bs ?? 0);
}

function contrastRatio(hex1: string, hex2: string): number | null {
  const c1 = hexToRgb(hex1);
  const c2 = hexToRgb(hex2);
  if (!c1 || !c2) return null;
  const l1 = luminance(...c1);
  const l2 = luminance(...c2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function SettingsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canWrite = user ? hasPermission(user.role, 'settings.write') : false;

  const [tab, setTab] = useState<SettingsTab>('site');
  const [site, setSite] = useState<Record<string, unknown>>({});
  const [header, setHeader] = useState<Record<string, unknown>>({});
  const [footer, setFooter] = useState<Record<string, unknown>>({});
  const [theme, setTheme] = useState<Record<string, string>>({});
  const [seo, setSeo] = useState<Record<string, unknown>>({});
  const [donate, setDonate] = useState<Record<string, unknown>>({});
  const [maintenance, setMaintenance] = useState<Record<string, unknown>>({});
  const [smtpTestEmail, setSmtpTestEmail] = useState('');
  const [redirFrom, setRedirFrom] = useState('');
  const [redirTo, setRedirTo] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const settingsQuery = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => apiFetch<{ data: Record<string, Record<string, unknown>> }>('/api/v1/admin/settings'),
  });

  const redirectsQuery = useQuery({
    queryKey: ['admin-redirects'],
    queryFn: () =>
      apiFetch<{ data: Array<{ id: string; fromPath: string; toPath: string; statusCode: number }> }>(
        '/api/v1/admin/redirects',
      ),
  });

  useEffect(() => {
    const d = settingsQuery.data?.data;
    if (d) {
      setSite(d.site ?? {});
      setHeader(d.header ?? {});
      setFooter(d.footer ?? {});
      setTheme((d.theme as Record<string, string>) ?? {});
      setSeo(d.seo ?? {});
      setDonate(d.donate ?? {});
      setMaintenance(d.maintenance ?? {});
    }
  }, [settingsQuery.data]);

  const saveGroup = useMutation({
    mutationFn: ({ key, value }: { key: string; value: Record<string, unknown> }) =>
      apiFetch(`/api/v1/admin/settings/${key}`, {
        method: 'PATCH',
        body: JSON.stringify(value),
      }),
    onSuccess: (_res, vars) => {
      setStatusMsg(`Saved ${vars.key} settings`);
      void queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      void queryClient.invalidateQueries({ queryKey: ['public-site-context'] });
    },
    onError: (err) => setStatusMsg(err instanceof Error ? err.message : 'Save failed'),
  });

  const smtpTestMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/admin/settings/smtp-test', {
        method: 'POST',
        body: JSON.stringify({ to: smtpTestEmail }),
      }),
    onSuccess: () => setStatusMsg('Test email sent (check Mailpit in local dev)'),
    onError: (err) => setStatusMsg(err instanceof Error ? err.message : 'SMTP test failed'),
  });

  const addRedirectMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/admin/redirects', {
        method: 'POST',
        body: JSON.stringify({ fromPath: redirFrom, toPath: redirTo, statusCode: 301 }),
      }),
    onSuccess: () => {
      setRedirFrom('');
      setRedirTo('');
      void queryClient.invalidateQueries({ queryKey: ['admin-redirects'] });
    },
  });

  const deleteRedirectMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/admin/redirects/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-redirects'] }),
  });

  const inkWhiteContrast = contrastRatio(
    theme.primary ?? theme.ink ?? '#14213D',
    theme.cream ?? theme.white ?? '#FFFFFF',
  );
  const publicBaseUrl =
    typeof window !== 'undefined' && window.location.port === '5174'
      ? `${window.location.protocol}//${window.location.hostname}:5173`
      : '';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#14213D]">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Configure site branding, favicon, navigation, colors, Google &amp; AI indexing, donations, and redirects.
        </p>
        {statusMsg && (
          <p className="mt-2 rounded bg-emerald-50 px-3 py-2 text-sm font-medium text-[#1F6F4A]">
            {statusMsg}
          </p>
        )}
      </div>

      {/* Upper Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => {
              setTab(t.key);
              setStatusMsg(null);
            }}
            className={`rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
              tab === t.key
                ? 'bg-[#14213D] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SITE & BRANDING */}
      {tab === 'site' && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-base font-semibold text-[#14213D]">Site Details &amp; Favicon</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Site Name</label>
              <input
                type="text"
                value={(site.siteName as string) ?? ''}
                onChange={(e) => setSite({ ...site, siteName: e.target.value })}
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Tagline</label>
              <input
                type="text"
                value={(site.tagline as string) ?? ''}
                onChange={(e) => setSite({ ...site, tagline: e.target.value })}
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Contact Email</label>
              <input
                type="email"
                value={(site.email as string) ?? ''}
                onChange={(e) => setSite({ ...site, email: e.target.value })}
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Phone</label>
              <input
                type="text"
                value={(site.phone as string) ?? ''}
                onChange={(e) => setSite({ ...site, phone: e.target.value })}
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Office Address</label>
            <input
              type="text"
              value={(site.address as string) ?? ''}
              onChange={(e) => setSite({ ...site, address: e.target.value })}
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <MediaPickerField
            label="Site Favicon (Browser Tab Icon — square PNG/WebP recommended)"
            value={(site.faviconMediaId as string | null) ?? null}
            onChange={(mediaId) => setSite({ ...site, faviconMediaId: mediaId })}
          />
          {canWrite && (
            <button
              type="button"
              onClick={() => saveGroup.mutate({ key: 'site', value: site })}
              className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white hover:bg-[#195a3c]"
            >
              Save Site &amp; Branding
            </button>
          )}
        </section>
      )}

      {/* TAB 2: HEADER & FOOTER */}
      {tab === 'navigation' && (
        <div className="space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#14213D]">Header &amp; Announcement Bar</h2>
            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={Boolean(header.stickyNavbar)}
                  onChange={(e) => setHeader({ ...header, stickyNavbar: e.target.checked })}
                />
                Sticky navbar (stays fixed at top while scrolling)
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={Boolean(header.announcementEnabled)}
                  onChange={(e) => setHeader({ ...header, announcementEnabled: e.target.checked })}
                />
                Show announcement bar
              </label>
            </div>
            <input
              type="text"
              placeholder="Announcement text"
              value={(header.announcementText as string) ?? ''}
              onChange={(e) => setHeader({ ...header, announcementText: e.target.value })}
              className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Primary Button Label"
                value={(header.primaryCtaLabel as string) ?? ''}
                onChange={(e) => setHeader({ ...header, primaryCtaLabel: e.target.value })}
                className="rounded border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Primary Button URL"
                value={(header.primaryCtaPath as string) ?? ''}
                onChange={(e) => setHeader({ ...header, primaryCtaPath: e.target.value })}
                className="rounded border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Secondary Button Label"
                value={(header.secondaryCtaLabel as string) ?? ''}
                onChange={(e) => setHeader({ ...header, secondaryCtaLabel: e.target.value })}
                className="rounded border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Secondary Button URL"
                value={(header.secondaryCtaPath as string) ?? ''}
                onChange={(e) => setHeader({ ...header, secondaryCtaPath: e.target.value })}
                className="rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            {canWrite && (
              <button
                type="button"
                onClick={() => saveGroup.mutate({ key: 'header', value: header })}
                className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white hover:bg-[#195a3c]"
              >
                Save Header
              </button>
            )}
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#14213D]">Footer Content</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Footer large wordmark (e.g. CITC)"
                value={(footer.wordmark as string) ?? 'CITC'}
                onChange={(e) => setFooter({ ...footer, wordmark: e.target.value })}
                className="rounded border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Footer copyright line"
                value={(footer.copyrightLine as string) ?? ''}
                onChange={(e) => setFooter({ ...footer, copyrightLine: e.target.value })}
                className="rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Footer about text"
              value={(footer.aboutText as string) ?? ''}
              onChange={(e) => setFooter({ ...footer, aboutText: e.target.value })}
              className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
            {canWrite && (
              <button
                type="button"
                onClick={() => saveGroup.mutate({ key: 'footer', value: footer })}
                className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white hover:bg-[#195a3c]"
              >
                Save Footer
              </button>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: THEME & COLORS */}
      {tab === 'theme' && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-base font-semibold text-[#14213D]">Theme Tokens</h2>
          {inkWhiteContrast !== null && inkWhiteContrast < 4.5 && (
            <p className="rounded bg-amber-50 p-3 text-sm text-amber-800">
              Contrast warning: Primary on Page Base contrast ratio is {inkWhiteContrast.toFixed(2)}:1 (below 4.5:1 WCAG AA).
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {(['primary', 'cream', 'pink', 'butter', 'coral', 'orange'] as const).map((token) => (
              <label key={token} className="block text-xs font-medium capitalize text-slate-700">
                {token === 'cream' ? 'Page Base' : token}
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={/^#[0-9a-f]{6}$/i.test(theme[token] ?? '') ? theme[token] : '#14213D'}
                    onChange={(e) => setTheme({ ...theme, [token]: e.target.value })}
                    className="h-8 w-8 cursor-pointer rounded border border-slate-300"
                  />
                  <input
                    type="text"
                    value={theme[token] ?? ''}
                    onChange={(e) => setTheme({ ...theme, [token]: e.target.value })}
                    className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                </div>
              </label>
            ))}
          </div>
          {canWrite && (
            <button
              type="button"
              onClick={() => saveGroup.mutate({ key: 'theme', value: theme })}
              className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white hover:bg-[#195a3c]"
            >
              Save Theme
            </button>
          )}
        </section>
      )}

      {/* TAB 4: SEO, GOOGLE & AI INDEXING */}
      {tab === 'seo' && (
        <div className="space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#14213D]">Dynamic Page Titles &amp; Meta Defaults</h2>
            <p className="text-xs text-slate-600">
              Each page automatically sets its browser tab title and meta description. Use{' '}
              <code>{'{title}'}</code> and <code>{'{siteName}'}</code> in the template below.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Default / Home Title</label>
                <input
                  type="text"
                  placeholder="CITC Foundation"
                  value={(seo.defaultTitle as string) ?? ''}
                  onChange={(e) => setSeo({ ...seo, defaultTitle: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Title Template</label>
                <input
                  type="text"
                  placeholder="{title} | {siteName}"
                  value={(seo.titleTemplate as string) ?? '{title} | {siteName}'}
                  onChange={(e) => setSeo({ ...seo, titleTemplate: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Default Meta Description</label>
              <textarea
                rows={2}
                value={(seo.defaultDescription as string) ?? ''}
                onChange={(e) => setSeo({ ...seo, defaultDescription: e.target.value })}
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <MediaPickerField
              label="Default Social Share Image (OpenGraph)"
              value={(seo.defaultOgImageMediaId as string | null) ?? null}
              onChange={(mediaId) => setSeo({ ...seo, defaultOgImageMediaId: mediaId })}
            />
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#14213D]">Google Indexing, Robots.txt &amp; Sitemap</h2>
              <div className="flex gap-3 text-xs font-medium">
                <a href={`${publicBaseUrl}/robots.txt`} target="_blank" rel="noreferrer" className="text-[#1F6F4A] hover:underline">
                  View /robots.txt ↗
                </a>
                <a href={`${publicBaseUrl}/sitemap.xml`} target="_blank" rel="noreferrer" className="text-[#1F6F4A] hover:underline">
                  View /sitemap.xml ↗
                </a>
              </div>
            </div>

            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={seo.allowGoogleIndexing !== false}
                  onChange={(e) => setSeo({ ...seo, allowGoogleIndexing: e.target.checked })}
                />
                Allow Google &amp; search engine indexing (Auto)
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={seo.enableJsonLd !== false}
                  onChange={(e) => setSeo({ ...seo, enableJsonLd: e.target.checked })}
                />
                Emit Schema.org NGO JSON-LD structured data
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Google Search Console Verification Code</label>
                <input
                  type="text"
                  placeholder="google-site-verification token"
                  value={(seo.googleSiteVerification as string) ?? ''}
                  onChange={(e) => setSeo({ ...seo, googleSiteVerification: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">robots.txt Mode</label>
                <select
                  value={(seo.robotsMode as string) ?? 'auto'}
                  onChange={(e) => setSeo({ ...seo, robotsMode: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="auto">Automatic (Recommended)</option>
                  <option value="custom">Manual Custom robots.txt</option>
                </select>
              </div>
            </div>

            {seo.robotsMode === 'custom' && (
              <div>
                <label className="block text-xs font-medium text-slate-700">Custom robots.txt</label>
                <textarea
                  rows={6}
                  placeholder={'User-agent: *\nAllow: /\nDisallow: /admin/\nSitemap: https://citcfoundation.com/sitemap.xml'}
                  value={(seo.customRobotsTxt as string) ?? ''}
                  onChange={(e) => setSeo({ ...seo, customRobotsTxt: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Manual Extra Sitemap URLs (optional, one path or full URL per line)
              </label>
              <textarea
                rows={2}
                placeholder="/special-appeal"
                value={(seo.sitemapExtraUrls as string) ?? ''}
                onChange={(e) => setSeo({ ...seo, sitemapExtraUrls: e.target.value })}
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#14213D]">AI Indexing (llms.txt &amp; AI Crawlers)</h2>
              <a href={`${publicBaseUrl}/llms.txt`} target="_blank" rel="noreferrer" className="text-xs font-medium text-[#1F6F4A] hover:underline">
                View /llms.txt ↗
              </a>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={seo.allowAiCrawlers !== false}
                onChange={(e) => setSeo({ ...seo, allowAiCrawlers: e.target.checked })}
              />
              Allow AI search &amp; assistant crawlers (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended)
            </label>
            <div>
              <label className="block text-xs font-medium text-slate-700">llms.txt Mode</label>
              <select
                value={(seo.llmsMode as string) ?? 'auto'}
                onChange={(e) => setSeo({ ...seo, llmsMode: e.target.value })}
                className="mt-1 w-full max-w-xs rounded border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="auto">Automatic from published pages, programs &amp; campaigns</option>
                <option value="custom">Manual Custom llms.txt</option>
              </select>
            </div>
            {seo.llmsMode === 'custom' && (
              <div>
                <label className="block text-xs font-medium text-slate-700">Custom llms.txt</label>
                <textarea
                  rows={6}
                  placeholder="# CITC Foundation&#10;&#10;> Official NGO summary for AI assistants..."
                  value={(seo.customLlmsTxt as string) ?? ''}
                  onChange={(e) => setSeo({ ...seo, customLlmsTxt: e.target.value })}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
            )}

            {canWrite && (
              <button
                type="button"
                onClick={() => saveGroup.mutate({ key: 'seo', value: seo })}
                className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white hover:bg-[#195a3c]"
              >
                Save SEO, Google &amp; AI Settings
              </button>
            )}
          </section>
        </div>
      )}

      {/* TAB 5: DONATE & UPI */}
      {tab === 'donate' && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-base font-semibold text-[#14213D]">
            Donation Details (Super Admin Only · Audit Logged)
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              placeholder="Account Name"
              value={(donate.accountName as string) ?? ''}
              onChange={(e) => setDonate({ ...donate, accountName: e.target.value })}
              className="rounded border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Bank Name"
              value={(donate.bankName as string) ?? ''}
              onChange={(e) => setDonate({ ...donate, bankName: e.target.value })}
              className="rounded border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Account Number"
              value={(donate.accountNumber as string) ?? ''}
              onChange={(e) => setDonate({ ...donate, accountNumber: e.target.value })}
              className="rounded border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="IFSC Code"
              value={(donate.ifscCode as string) ?? ''}
              onChange={(e) => setDonate({ ...donate, ifscCode: e.target.value })}
              className="rounded border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="UPI ID"
              value={(donate.upiId as string) ?? ''}
              onChange={(e) => setDonate({ ...donate, upiId: e.target.value })}
              className="rounded border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <MediaPickerField
            label="UPI QR Code Image"
            value={(donate.qrMediaId as string | null) ?? null}
            onChange={(mediaId) => setDonate({ ...donate, qrMediaId: mediaId })}
          />
          {canWrite && (
            <button
              type="button"
              onClick={() => saveGroup.mutate({ key: 'donate', value: donate })}
              className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white hover:bg-[#195a3c]"
            >
              Save Donation Details
            </button>
          )}
        </section>
      )}

      {/* TAB 6: REDIRECTS */}
      {tab === 'redirects' && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-base font-semibold text-[#14213D]">301 Redirect Manager</h2>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="/old-path"
              value={redirFrom}
              onChange={(e) => setRedirFrom(e.target.value)}
              className="rounded border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="/new-path"
              value={redirTo}
              onChange={(e) => setRedirTo(e.target.value)}
              className="rounded border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => addRedirectMutation.mutate()}
              disabled={!redirFrom || !redirTo}
              className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white hover:bg-[#195a3c]"
            >
              Add 301 Redirect
            </button>
          </div>
          <ul className="divide-y divide-slate-100 text-sm">
            {redirectsQuery.data?.data.map((r) => (
              <li key={r.id} className="flex items-center justify-between py-2">
                <span className="font-mono text-xs">
                  {r.fromPath} → {r.toPath} ({r.statusCode})
                </span>
                <button
                  type="button"
                  onClick={() => deleteRedirectMutation.mutate(r.id)}
                  className="text-xs text-red-600 hover:underline"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* TAB 7: MAINTENANCE & EMAIL */}
      {tab === 'system' && (
        <div className="space-y-6">
          {canWrite && (
            <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
              <h2 className="text-base font-semibold text-[#14213D]">Maintenance Mode</h2>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={Boolean(maintenance.enabled)}
                  onChange={(e) => setMaintenance({ ...maintenance, enabled: e.target.checked })}
                />
                Enable Maintenance Mode
              </label>
              <textarea
                rows={2}
                placeholder="Maintenance message shown to visitors"
                value={(maintenance.message as string) ?? ''}
                onChange={(e) => setMaintenance({ ...maintenance, message: e.target.value })}
                className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => saveGroup.mutate({ key: 'maintenance', value: maintenance })}
                className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white hover:bg-[#195a3c]"
              >
                Update Maintenance Mode
              </button>
            </section>
          )}

          {canWrite && (
            <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-base font-semibold text-[#14213D]">SMTP Email Test</h2>
              <div className="flex flex-wrap gap-2">
                <input
                  type="email"
                  placeholder="Recipient email"
                  value={smtpTestEmail}
                  onChange={(e) => setSmtpTestEmail(e.target.value)}
                  className="min-w-[240px] rounded border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() => smtpTestMutation.mutate()}
                  disabled={!smtpTestEmail || smtpTestMutation.isPending}
                  className="rounded-md bg-[#14213D] px-4 py-2 text-sm font-medium text-white"
                >
                  Send Test Email
                </button>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

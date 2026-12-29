import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hasPermission } from '@citcf/shared';
import { apiFetch } from '../lib/api.js';
import { useAuth } from '../contexts/AuthContext.js';
import { MediaPickerField } from '../components/editor/MediaPickerModal.js';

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

  const [site, setSite] = useState<Record<string, unknown>>({});
  const [header, setHeader] = useState<Record<string, unknown>>({});
  const [footer, setFooter] = useState<Record<string, unknown>>({});
  const [theme, setTheme] = useState<Record<string, string>>({});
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
    theme.primary ?? theme.ink ?? '#3D0019',
    theme.cream ?? theme.white ?? '#FFF5DA',
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#14213D]">Settings & Redirects</h1>
        {statusMsg && <p className="mt-2 text-sm font-medium text-[#1F6F4A]">{statusMsg}</p>}
      </div>

      {/* Site Details */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-base font-semibold text-[#14213D]">Site Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <input
            type="text"
            placeholder="Site Name"
            value={(site.siteName as string) ?? ''}
            onChange={(e) => setSite({ ...site, siteName: e.target.value })}
            className="rounded border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="email"
            placeholder="Contact Email"
            value={(site.email as string) ?? ''}
            onChange={(e) => setSite({ ...site, email: e.target.value })}
            className="rounded border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Phone"
            value={(site.phone as string) ?? ''}
            onChange={(e) => setSite({ ...site, phone: e.target.value })}
            className="rounded border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Address"
            value={(site.address as string) ?? ''}
            onChange={(e) => setSite({ ...site, address: e.target.value })}
            className="rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => saveGroup.mutate({ key: 'site', value: site })}
            className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white"
          >
            Save Site Details
          </button>
        )}
      </section>

      {/* Header & Announcement */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-base font-semibold text-[#14213D]">Header & Announcement Bar</h2>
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
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => saveGroup.mutate({ key: 'header', value: header })}
            className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white"
          >
            Save Header
          </button>
        )}
      </section>

      {/* Theme Colors */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-base font-semibold text-[#14213D]">Theme Tokens</h2>
        {inkWhiteContrast !== null && inkWhiteContrast < 4.5 && (
          <p className="rounded bg-amber-50 p-3 text-sm text-amber-800">
            Contrast warning: Ink on White contrast ratio is {inkWhiteContrast.toFixed(2)}:1 (below 4.5:1 WCAG AA).
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {(['primary', 'cream', 'pink', 'butter', 'coral', 'orange'] as const).map((token) => (
            <label key={token} className="block text-xs font-medium capitalize text-slate-700">
              {token}
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(theme[token] ?? '') ? theme[token] : '#3D0019'}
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
            className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white"
          >
            Save Theme
          </button>
        )}
      </section>

      {/* Donate Details (Super Admin Only) */}
      {canWrite && (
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
          <button
            type="button"
            onClick={() => saveGroup.mutate({ key: 'donate', value: donate })}
            className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white"
          >
            Save Donation Details
          </button>
        </section>
      )}

      {/* Footer & Maintenance */}
      {canWrite && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-base font-semibold text-[#14213D]">Footer & Maintenance Mode</h2>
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
          <button
            type="button"
            onClick={() => saveGroup.mutate({ key: 'footer', value: footer })}
            className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white"
          >
            Save Footer
          </button>
          <div className="border-t border-slate-200 pt-4">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={Boolean(maintenance.enabled)}
                onChange={(e) => setMaintenance({ ...maintenance, enabled: e.target.checked })}
              />
              Enable Maintenance Mode
            </label>
            <button
              type="button"
              onClick={() => saveGroup.mutate({ key: 'maintenance', value: maintenance })}
              className="mt-2 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium"
            >
              Update Maintenance Mode
            </button>
          </div>
        </section>
      )}

      {/* SMTP Test */}
      {canWrite && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-base font-semibold text-[#14213D]">SMTP Test</h2>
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

      {/* Redirect Manager */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-base font-semibold text-[#14213D]">Redirect Manager</h2>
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
            className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white"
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
    </div>
  );
}

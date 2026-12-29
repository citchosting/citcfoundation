import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hasPermission } from '@citcf/shared';
import { apiFetch } from '../lib/api.js';
import { useAuth } from '../contexts/AuthContext.js';

type Tab = 'programs' | 'posts' | 'events' | 'team' | 'testimonials' | 'partners' | 'documents';

interface ContentRow {
  id: string;
  title?: string;
  name?: string;
  quote?: string;
  status: string;
  consentOnFile?: boolean;
}

export function ContentPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('programs');
  const [field1, setField1] = useState('');
  const [field2, setField2] = useState('');
  const [consent, setConsent] = useState(false);

  const canPublish = user ? hasPermission(user.role, 'content.publish') : false;
  const canDelete = user ? hasPermission(user.role, 'content.delete') : false;

  const listQuery = useQuery({
    queryKey: ['admin-content', tab],
    queryFn: () => apiFetch<{ data: ContentRow[] }>(`/api/v1/admin/content/${tab}`),
  });

  const mediaPdfQuery = useQuery({
    queryKey: ['admin-media-pdfs'],
    enabled: tab === 'documents',
    queryFn: () => apiFetch<{ data: Array<{ id: string; originalName: string }> }>('/api/v1/admin/media?kind=PDF'),
  });

  const createMutation = useMutation({
    mutationFn: () => {
      let body: Record<string, unknown> = {};
      if (tab === 'programs') body = { title: field1, summary: field2 };
      if (tab === 'posts') body = { title: field1, excerpt: field2 };
      if (tab === 'events')
        body = { title: field1, venue: field2, startAt: new Date(Date.now() + 86400000 * 7).toISOString() };
      if (tab === 'team') body = { name: field1, roleTitle: field2 || 'Member', group: 'TEAM' };
      if (tab === 'testimonials') body = { quote: field1, authorName: field2 || 'Community Member', consentOnFile: consent };
      if (tab === 'partners') body = { name: field1, websiteUrl: field2 || null };
      if (tab === 'documents') body = { title: field1, mediaId: field2, category: 'ANNUAL_REPORT' };

      return apiFetch(`/api/v1/admin/content/${tab}`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      setField1('');
      setField2('');
      setConsent(false);
      void queryClient.invalidateQueries({ queryKey: ['admin-content', tab] });
    },
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/admin/content/${tab}/${id}/publish`, { method: 'POST' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-content', tab] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/admin/content/${tab}/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-content', tab] }),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#14213D]">NGO Content</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage programs, news, events, team, testimonials, partners, and documents.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['programs', 'posts', 'events', 'team', 'testimonials', 'partners', 'documents'] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setTab(t);
              setField1('');
              setField2('');
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium capitalize ${
              tab === t ? 'bg-[#14213D] text-white' : 'border border-slate-300 bg-white text-slate-700'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            placeholder={
              tab === 'testimonials' ? 'Quote' : tab === 'team' || tab === 'partners' ? 'Name' : 'Title'
            }
            value={field1}
            onChange={(e) => setField1(e.target.value)}
            className="rounded border border-slate-300 px-3 py-2 text-sm"
          />
          {tab === 'documents' ? (
            <select
              required
              value={field2}
              onChange={(e) => setField2(e.target.value)}
              className="rounded border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select PDF from Media Library...</option>
              {mediaPdfQuery.data?.data.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.originalName}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              placeholder={
                tab === 'team'
                  ? 'Role title'
                  : tab === 'testimonials'
                    ? 'Author name'
                    : tab === 'events'
                      ? 'Venue'
                      : tab === 'partners'
                        ? 'Website URL (optional)'
                        : 'Summary / excerpt'
              }
              value={field2}
              onChange={(e) => setField2(e.target.value)}
              className="rounded border border-slate-300 px-3 py-2 text-sm"
            />
          )}
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white hover:bg-[#195a3c]"
          >
            Add {tab.slice(0, -1)}
          </button>
        </div>

        {tab === 'testimonials' && (
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            Consent on file from speaker
          </label>
        )}
      </form>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        {listQuery.isLoading ? (
          <p className="p-5 text-sm text-slate-600">Loading...</p>
        ) : !listQuery.data?.data.length ? (
          <p className="p-8 text-center text-sm text-slate-500">No items yet.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {listQuery.data.data.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {row.title || row.name || row.quote}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs">{row.status}</span>
                  </td>
                  <td className="space-x-3 px-4 py-3 text-right">
                    {canPublish && row.status !== 'PUBLISHED' && (
                      <button
                        type="button"
                        onClick={() => publishMutation.mutate(row.id)}
                        className="text-xs font-semibold text-[#1F6F4A] hover:underline"
                      >
                        Publish
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Delete this item?')) deleteMutation.mutate(row.id);
                        }}
                        className="text-xs text-red-600 hover:underline"
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

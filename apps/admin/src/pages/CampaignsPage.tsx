import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hasPermission } from '@citcf/shared';
import { apiFetch } from '../lib/api.js';
import { useAuth } from '../contexts/AuthContext.js';
import { MediaPickerField } from '../components/editor/MediaPickerModal.js';

interface CampaignRow {
  id: string;
  title: string;
  slug: string;
  summary: string;
  status: string;
  suggestedAmounts: number[];
  coverMedia: { variants: { thumb?: string } } | null;
}

export function CampaignsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [coverMediaId, setCoverMediaId] = useState<string | null>(null);
  const [amountsText, setAmountsText] = useState('500, 1000, 2500, 5000');

  const canPublish = user ? hasPermission(user.role, 'content.publish') : false;
  const canDelete = user ? hasPermission(user.role, 'content.delete') : false;

  const listQuery = useQuery({
    queryKey: ['admin-campaigns'],
    queryFn: () => apiFetch<{ data: CampaignRow[] }>('/api/v1/admin/campaigns'),
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const suggestedAmounts = amountsText
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      return apiFetch('/api/v1/admin/campaigns', {
        method: 'POST',
        body: JSON.stringify({
          title,
          summary,
          coverMediaId,
          suggestedAmounts: suggestedAmounts.length ? suggestedAmounts : [500, 1000, 2500, 5000],
        }),
      });
    },
    onSuccess: () => {
      setTitle('');
      setSummary('');
      setCoverMediaId(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-campaigns'] });
    },
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/admin/campaigns/${id}/publish`, { method: 'POST' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-campaigns'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/admin/campaigns/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-campaigns'] }),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#14213D]">Campaigns</h1>
        <p className="mt-1 text-sm text-slate-600">
          Create and publish fundraising campaigns shown on the home page and campaign detail pages.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#14213D]">New Campaign</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            required
            placeholder="Campaign title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Suggested amounts (comma-separated, e.g. 500, 1000, 2500)"
            value={amountsText}
            onChange={(e) => setAmountsText(e.target.value)}
            className="rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <textarea
          rows={2}
          placeholder="Short summary"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
        />
        <MediaPickerField label="Campaign Photo" value={coverMediaId} onChange={setCoverMediaId} />
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white hover:bg-[#195a3c]"
        >
          {createMutation.isPending ? 'Creating...' : 'Create Campaign'}
        </button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        {listQuery.isLoading ? (
          <p className="p-5 text-sm text-slate-600">Loading campaigns...</p>
        ) : !listQuery.data?.data.length ? (
          <p className="p-8 text-center text-sm text-slate-500">No campaigns created yet.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Campaign</th>
                <th className="px-4 py-3">URL</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {listQuery.data.data.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">{c.title}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">/campaigns/{c.slug}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs">{c.status}</span>
                  </td>
                  <td className="space-x-3 px-4 py-3 text-right">
                    {canPublish && c.status !== 'PUBLISHED' && (
                      <button
                        type="button"
                        onClick={() => publishMutation.mutate(c.id)}
                        className="text-xs font-semibold text-[#1F6F4A] hover:underline"
                      >
                        Publish
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete "${c.title}"?`)) deleteMutation.mutate(c.id);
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

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hasPermission } from '@citcf/shared';
import { apiFetch } from '../lib/api.js';
import { useAuth } from '../contexts/AuthContext.js';
import { MediaPickerField } from '../components/editor/MediaPickerModal.js';
import { TiptapEditor } from '../components/TiptapEditor.js';
import { TablePagination, usePagination } from '../components/TablePagination.js';

interface CampaignRow {
  id: string;
  title: string;
  slug: string;
  summary: string;
  body: string;
  status: string;
  suggestedAmounts: number[];
  allowCustomAmount: boolean;
  sortOrder: number;
  coverMediaId: string | null;
  coverMedia: { variants: { thumb?: string } } | null;
}

function slugifyTitle(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function CampaignsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DRAFT' | 'PUBLISHED'>('ALL');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState('');
  const [coverMediaId, setCoverMediaId] = useState<string | null>(null);
  const [amountsText, setAmountsText] = useState('500, 1000, 2500, 5000');
  const [allowCustomAmount, setAllowCustomAmount] = useState(true);
  const [sortOrder, setSortOrder] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canWrite = user ? hasPermission(user.role, 'content.write') : false;
  const canPublish = user ? hasPermission(user.role, 'content.publish') : false;
  const canDelete = user ? hasPermission(user.role, 'content.delete') : false;

  const listQuery = useQuery({
    queryKey: ['admin-campaigns'],
    queryFn: () => apiFetch<{ data: CampaignRow[] }>('/api/v1/admin/campaigns'),
  });

  const resetForm = () => {
    setEditingId(null);
    setSlugTouched(false);
    setTitle('');
    setSlug('');
    setSummary('');
    setBody('');
    setCoverMediaId(null);
    setAmountsText('500, 1000, 2500, 5000');
    setAllowCustomAmount(true);
    setSortOrder(0);
    setErrorMsg(null);
  };

  const openCreate = () => {
    resetForm();
    setEditorOpen(true);
  };

  const openEdit = (c: CampaignRow) => {
    setEditingId(c.id);
    setSlugTouched(true);
    setTitle(c.title);
    setSlug(c.slug);
    setSummary(c.summary ?? '');
    setBody(c.body ?? '');
    setCoverMediaId(c.coverMediaId ?? null);
    setAmountsText((c.suggestedAmounts ?? [500, 1000, 2500, 5000]).join(', '));
    setAllowCustomAmount(c.allowCustomAmount ?? true);
    setSortOrder(c.sortOrder ?? 0);
    setErrorMsg(null);
    setEditorOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const suggestedAmounts = amountsText
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      const payload = {
        title,
        slug: slug || undefined,
        summary,
        body,
        coverMediaId,
        suggestedAmounts: suggestedAmounts.length ? suggestedAmounts : [500, 1000, 2500, 5000],
        allowCustomAmount,
        sortOrder: Number(sortOrder) || 0,
      };
      if (editingId) {
        return apiFetch(`/api/v1/admin/campaigns/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      }
      return apiFetch('/api/v1/admin/campaigns', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      setEditorOpen(false);
      resetForm();
      void queryClient.invalidateQueries({ queryKey: ['admin-campaigns'] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Save failed'),
  });

  const publishMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'publish' | 'unpublish' }) =>
      apiFetch(`/api/v1/admin/campaigns/${id}/${action}`, { method: 'POST' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-campaigns'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/admin/campaigns/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-campaigns'] }),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    saveMutation.mutate();
  };

  const rows = (listQuery.data?.data ?? []).filter((c) => {
    if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
    if (!search.trim()) return true;
    return `${c.title} ${c.slug} ${c.summary}`.toLowerCase().includes(search.trim().toLowerCase());
  });
  const pagination = usePagination(rows, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">Campaigns</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, edit, publish, and manage fundraising campaigns and donation presets.
          </p>
        </div>
        {canWrite && !editorOpen && (
          <button
            type="button"
            onClick={openCreate}
            className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#195a3c]"
          >
            + Add Campaign
          </button>
        )}
      </div>

      {editorOpen ? (
        <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-3.5">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              ← Back to Campaigns
            </button>
            <h2 className="text-base font-bold text-[#14213D]">
              {editingId ? 'Edit Campaign' : 'New Campaign'}
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 p-5 text-sm">
            {errorMsg && (
              <div role="alert" className="rounded bg-red-50 px-3 py-2 text-xs text-red-700">
                {errorMsg}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Campaign Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => {
                    const next = e.target.value;
                    setTitle(next);
                    if (!slugTouched) setSlug(slugifyTitle(next));
                  }}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">URL Slug (/campaigns/...)</label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Suggested Amounts (comma-separated)
                </label>
                <input
                  type="text"
                  value={amountsText}
                  onChange={(e) => setAmountsText(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Sort Order</label>
                <input
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(Number(e.target.value))}
                  className="mt-1 w-28 rounded border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={allowCustomAmount}
                onChange={(e) => setAllowCustomAmount(e.target.checked)}
              />
              Allow custom &ldquo;Other Amount&rdquo; donation input
            </label>

            <div>
              <label className="block text-xs font-medium text-slate-700">Short Summary</label>
              <textarea
                rows={2}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
              />
            </div>

            <MediaPickerField label="Campaign Cover Photo" value={coverMediaId} onChange={setCoverMediaId} />

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Campaign Story &amp; Details</label>
              <TiptapEditor value={body} onChange={setBody} />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-md border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="rounded-md bg-[#1F6F4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#195a3c]"
              >
                {saveMutation.isPending ? 'Saving...' : editingId ? 'Save Changes' : 'Create Campaign'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
            <input
              type="search"
              placeholder="Search campaigns..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-w-[200px] flex-1 rounded border border-slate-300 px-3 py-1.5 text-sm"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'DRAFT' | 'PUBLISHED')}
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm"
              aria-label="Filter by status"
            >
              <option value="ALL">All Statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            {listQuery.isLoading ? (
              <p className="p-5 text-sm text-slate-600">Loading campaigns...</p>
            ) : !rows.length ? (
              <p className="p-8 text-center text-sm text-slate-500">No campaigns match your filters.</p>
            ) : (
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="w-12 px-4 py-3">#</th>
                    <th className="px-4 py-3">Campaign</th>
                    <th className="px-4 py-3">Amounts</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagination.pagedItems.map((c, idx) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {pagination.startIndex + idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {c.coverMedia?.variants.thumb && (
                            <img
                              src={c.coverMedia.variants.thumb}
                              alt=""
                              className="h-10 w-14 shrink-0 rounded object-cover"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">{c.title}</p>
                            <p className="text-xs text-slate-500">/campaigns/{c.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {(c.suggestedAmounts ?? []).map((a) => `₹${a}`).join(', ')}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            c.status === 'PUBLISHED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="space-x-3 whitespace-nowrap px-4 py-3 text-right">
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            className="text-xs font-semibold text-[#14213D] hover:underline"
                          >
                            Edit
                          </button>
                        )}
                        {canPublish &&
                          (c.status !== 'PUBLISHED' ? (
                            <button
                              type="button"
                              onClick={() => publishMutation.mutate({ id: c.id, action: 'publish' })}
                              className="text-xs font-semibold text-[#1F6F4A] hover:underline"
                            >
                              Publish
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => publishMutation.mutate({ id: c.id, action: 'unpublish' })}
                              className="text-xs font-medium text-amber-700 hover:underline"
                            >
                              Unpublish
                            </button>
                          ))}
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
            <TablePagination
              page={pagination.page}
              pageSize={pagination.pageSize}
              totalItems={pagination.totalItems}
              totalPages={pagination.totalPages}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
            />
          </div>
        </>
      )}
    </div>
  );
}

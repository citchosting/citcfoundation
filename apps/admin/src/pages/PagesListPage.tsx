import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hasPermission } from '@citcf/shared';
import { apiFetch } from '../lib/api.js';
import { useAuth } from '../contexts/AuthContext.js';
import { TablePagination, usePagination } from '../components/TablePagination.js';

interface PageSummary {
  id: string;
  title: string;
  slug: string;
  isHome: boolean;
  template: string;
  status: string;
  version: number;
  publishedAt: string | null;
  updatedAt: string;
  deletedAt: string | null;
}

export function PagesListPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [trash, setTrash] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PUBLISHED' | 'DRAFT' | 'SCHEDULED'>('ALL');
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canDelete = user ? hasPermission(user.role, 'pages.delete') : false;

  const { data, isLoading } = useQuery({
    queryKey: ['admin-pages', trash, search],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (trash) qs.set('trash', 'true');
      if (search) qs.set('search', search);
      return apiFetch<{ data: PageSummary[] }>(`/api/v1/admin/pages?${qs.toString()}`);
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/admin/pages', {
        method: 'POST',
        body: JSON.stringify({ title, slug }),
      }),
    onSuccess: () => {
      setTitle('');
      setSlug('');
      setSlugTouched(false);
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-pages'] });
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Failed to create page'),
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/admin/pages/${id}/duplicate`, { method: 'POST' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-pages'] }),
  });

  const trashMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/admin/pages/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-pages'] }),
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/admin/pages/${id}/restore`, { method: 'POST' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-pages'] }),
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  const filteredPages = (data?.data ?? []).filter((p) =>
    statusFilter === 'ALL' ? true : p.status === statusFilter,
  );
  const pagination = usePagination(filteredPages, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">Pages</h1>
          <p className="mt-1 text-sm text-slate-600">Build and publish website pages with blocks.</p>
        </div>
        <button
          type="button"
          onClick={() => setTrash(!trash)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          {trash ? 'View Active Pages' : 'View Trash'}
        </button>
      </div>

      {!trash && (
        <form
          onSubmit={handleCreate}
          className="rounded-lg border border-slate-200 bg-white p-4 space-y-3"
        >
          <p className="text-sm font-semibold text-[#14213D]">Create New Page</p>
          {error && (
            <div className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
          )}
          <div className="flex flex-wrap gap-3">
            <input
              type="text"
              required
              placeholder="Page title (e.g. About Us)"
              value={title}
              onChange={(e) => {
                const next = e.target.value;
                setTitle(next);
                if (!slugTouched) {
                  setSlug(
                    next
                      .toLowerCase()
                      .trim()
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-+|-+$/g, ''),
                  );
                }
              }}
              className="min-w-[200px] flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="URL slug (e.g. about or programs/education)"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              className="min-w-[200px] flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white hover:bg-[#195a3c]"
            >
              Create Page
            </button>
          </div>
        </form>
      )}

      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
          <input
            type="search"
            placeholder="Search pages by title or slug..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              pagination.setPage(1);
            }}
            className="min-w-[200px] flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            aria-label="Filter pages by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'ALL' | 'PUBLISHED' | 'DRAFT' | 'SCHEDULED');
              pagination.setPage(1);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="ALL">All Statuses</option>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Draft</option>
            <option value="SCHEDULED">Scheduled</option>
          </select>
        </div>

        {isLoading ? (
          <p className="p-5 text-sm text-slate-600">Loading pages...</p>
        ) : !filteredPages.length ? (
          <p className="p-8 text-center text-sm text-slate-500">
            {trash ? 'Trash is empty.' : 'No pages found.'}
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="w-12 px-4 py-3">#</th>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">URL</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagination.pagedItems.map((p, idx) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {pagination.startIndex + idx + 1}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                      {p.title}{' '}
                      {p.isHome && (
                        <span className="ml-1 rounded bg-[#EEF4F1] px-2 py-0.5 text-xs text-[#1F6F4A]">
                          Home
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">/{p.slug}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {p.status}
                      </span>
                    </td>
                    <td className="space-x-3 px-4 py-3 text-right">
                      {!trash ? (
                        <>
                          <Link
                            to={`/pages/${p.id}`}
                            className="font-medium text-[#1F6F4A] hover:underline"
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => duplicateMutation.mutate(p.id)}
                            className="text-slate-600 hover:underline"
                          >
                            Duplicate
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Move "${p.title}" to trash?`)) {
                                  trashMutation.mutate(p.id);
                                }
                              }}
                              className="text-red-600 hover:underline"
                            >
                              Trash
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => restoreMutation.mutate(p.id)}
                          className="font-medium text-[#1F6F4A] hover:underline"
                        >
                          Restore
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                </tbody>
              </table>
            </div>
            <TablePagination
              page={pagination.page}
              pageSize={pagination.pageSize}
              totalItems={pagination.totalItems}
              totalPages={pagination.totalPages}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
            />
          </>
        )}
      </div>
    </div>
  );
}

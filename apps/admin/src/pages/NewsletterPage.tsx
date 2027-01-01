import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api.js';
import { TablePagination, usePagination } from '../components/TablePagination.js';

interface SubscriberRow {
  id: string;
  email: string;
  consentText: string;
  subscribedAt: string;
}

export function NewsletterPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['admin-newsletter'],
    queryFn: () => apiFetch<{ data: SubscriberRow[] }>('/api/v1/admin/newsletter'),
  });

  const addMutation = useMutation({
    mutationFn: (email: string) =>
      apiFetch('/api/v1/admin/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    onSuccess: () => {
      setNewEmail('');
      setAddError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-newsletter'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => setAddError(err instanceof Error ? err.message : 'Failed to add subscriber'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/admin/newsletter/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-newsletter'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
  });

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    addMutation.mutate(newEmail.trim());
  };

  const rows = (listQuery.data?.data ?? []).filter((s) =>
    !search.trim() ? true : s.email.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const pagination = usePagination(rows, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">
            Newsletter Subscribers ({listQuery.data?.data.length ?? 0})
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage subscribers collected from the website footer, add manually, or export CSV.
          </p>
        </div>

        <a
          href="/api/v1/admin/newsletter/export.csv"
          className="rounded-md bg-[#1F6F4A] px-4 py-2 text-xs font-medium text-white hover:bg-[#195a3c]"
        >
          Export CSV
        </a>
      </div>

      <form onSubmit={handleAdd} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Add Subscriber Manually
        </p>
        {addError && <p className="text-xs text-red-600">{addError}</p>}
        <div className="flex flex-wrap gap-2">
          <input
            type="email"
            required
            placeholder="subscriber@example.com"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="min-w-[220px] flex-1 rounded border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={addMutation.isPending}
            className="rounded-md bg-[#14213D] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            {addMutation.isPending ? 'Adding...' : 'Add Subscriber'}
          </button>
        </div>
      </form>

      <div className="rounded-lg border border-slate-200 bg-white p-3">
        <input
          type="search"
          placeholder="Search subscribers by email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
        />
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        {listQuery.isLoading ? (
          <p className="p-5 text-sm text-slate-600">Loading subscribers...</p>
        ) : !rows.length ? (
          <p className="p-8 text-center text-sm text-slate-500">No subscribers match your search.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="w-12 px-4 py-3">#</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Source / Consent</th>
                <th className="px-4 py-3">Subscribed (IST)</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagination.pagedItems.map((s, idx) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {pagination.startIndex + idx + 1}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">{s.email}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{s.consentText}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {new Date(s.subscribedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Remove ${s.email}?`)) deleteMutation.mutate(s.id);
                      }}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Delete
                    </button>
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
    </div>
  );
}

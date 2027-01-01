import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api.js';
import { TablePagination, usePagination } from '../components/TablePagination.js';

interface FormRow {
  id: string;
  key: string;
  title: string;
  _count: { submissions: number };
}

interface SubmissionRow {
  id: string;
  data: Record<string, unknown>;
  isRead: boolean;
  notes: string;
  emailSent: boolean;
  createdAt: string;
}

export function FormsPage() {
  const queryClient = useQueryClient();
  const [selectedFormId, setSelectedFormId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [readFilter, setReadFilter] = useState<'ALL' | 'UNREAD' | 'READ'>('ALL');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const formsQuery = useQuery({
    queryKey: ['admin-forms'],
    queryFn: () => apiFetch<{ data: FormRow[] }>('/api/v1/admin/forms'),
  });

  const activeFormId = selectedFormId || formsQuery.data?.data[0]?.id || '';

  const submissionsQuery = useQuery({
    queryKey: ['admin-form-submissions', activeFormId],
    enabled: Boolean(activeFormId),
    queryFn: () =>
      apiFetch<{ data: SubmissionRow[] }>(`/api/v1/admin/forms/${activeFormId}/submissions`),
  });

  const updateSubmission = useMutation({
    mutationFn: ({ subId, body }: { subId: string; body: { isRead?: boolean; notes?: string } }) =>
      apiFetch(`/api/v1/admin/forms/submissions/${subId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-form-submissions', activeFormId] });
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
  });

  const deleteSubmission = useMutation({
    mutationFn: (subId: string) =>
      apiFetch(`/api/v1/admin/forms/submissions/${subId}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-form-submissions', activeFormId] });
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
  });

  const filteredSubmissions = (submissionsQuery.data?.data ?? []).filter((sub) => {
    if (readFilter === 'UNREAD' && sub.isRead) return false;
    if (readFilter === 'READ' && !sub.isRead) return false;
    if (!search.trim()) return true;
    const text = `${JSON.stringify(sub.data)} ${sub.notes ?? ''}`.toLowerCase();
    return text.includes(search.trim().toLowerCase());
  });
  const pagination = usePagination(filteredSubmissions, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">Forms &amp; Inbox</h1>
          <p className="mt-1 text-sm text-slate-600">
            View Contact and Volunteer submissions, add internal notes, filter unread items, and export CSV.
          </p>
        </div>

        {activeFormId && (
          <a
            href={`/api/v1/admin/forms/${activeFormId}/submissions/export.csv`}
            className="rounded-md bg-[#1F6F4A] px-4 py-2 text-xs font-medium text-white hover:bg-[#195a3c]"
          >
            Export CSV
          </a>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {formsQuery.data?.data.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setSelectedFormId(f.id)}
            className={`rounded-md px-3.5 py-1.5 text-sm font-medium ${
              activeFormId === f.id
                ? 'bg-[#14213D] text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {f.title} ({f._count.submissions})
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <input
          type="search"
          placeholder="Search name, email, message, or notes..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-w-[200px] flex-1 rounded border border-slate-300 px-3 py-1.5 text-sm"
        />
        <select
          value={readFilter}
          onChange={(e) => setReadFilter(e.target.value as 'ALL' | 'UNREAD' | 'READ')}
          className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm"
          aria-label="Filter by read status"
        >
          <option value="ALL">All Submissions</option>
          <option value="UNREAD">Unread Only</option>
          <option value="READ">Read Only</option>
        </select>
      </div>

      <div className="space-y-3">
        {submissionsQuery.isLoading ? (
          <p className="text-sm text-slate-600">Loading submissions...</p>
        ) : !filteredSubmissions.length ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No submissions match your filters.
          </div>
        ) : (
          <>
            {pagination.pagedItems.map((sub, idx) => {
              const noteVal = noteDrafts[sub.id] ?? sub.notes ?? '';
              return (
                <div
                  key={sub.id}
                  className={`rounded-lg border bg-white p-4 space-y-3 ${
                    sub.isRead ? 'border-slate-200' : 'border-[#1F6F4A] ring-1 ring-[#1F6F4A]/30'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
                        #{pagination.startIndex + idx + 1}
                      </span>
                    {!sub.isRead && (
                      <span className="rounded-full bg-[#1F6F4A] px-2 py-0.5 text-[10px] font-semibold text-white">
                        NEW
                      </span>
                    )}
                    <span>
                      {new Date(sub.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} ·{' '}
                      {sub.emailSent ? 'Email sent' : 'Saved in DB'}
                    </span>
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        updateSubmission.mutate({ subId: sub.id, body: { isRead: !sub.isRead } })
                      }
                      className="font-medium text-[#1F6F4A] hover:underline"
                    >
                      {sub.isRead ? 'Mark Unread' : 'Mark Read'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Delete this submission?')) {
                          deleteSubmission.mutate(sub.id);
                        }
                      }}
                      className="text-red-600 hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  {Object.entries(sub.data).map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-xs font-semibold uppercase text-slate-500">{k}</dt>
                      <dd className="break-words text-slate-800">{String(v)}</dd>
                    </div>
                  ))}
                </dl>

                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <input
                    type="text"
                    placeholder="Internal admin note..."
                    value={noteVal}
                    onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                    className="min-w-[200px] flex-1 rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => updateSubmission.mutate({ subId: sub.id, body: { notes: noteVal } })}
                    className="rounded border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Save Note
                  </button>
                </div>
              </div>
            );
          })}
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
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
    </div>
  );
}

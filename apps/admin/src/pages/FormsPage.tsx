import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api.js';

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
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ['admin-form-submissions', activeFormId] }),
  });

  const deleteSubmission = useMutation({
    mutationFn: (subId: string) =>
      apiFetch(`/api/v1/admin/forms/submissions/${subId}`, { method: 'DELETE' }),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ['admin-form-submissions', activeFormId] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">Forms & Inbox</h1>
          <p className="mt-1 text-sm text-slate-600">
            View submissions, mark read/unread, and export CSV safely.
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
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              activeFormId === f.id
                ? 'bg-[#14213D] text-white'
                : 'border border-slate-300 bg-white text-slate-700'
            }`}
          >
            {f.title} ({f._count.submissions})
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {submissionsQuery.isLoading ? (
          <p className="text-sm text-slate-600">Loading submissions...</p>
        ) : !submissionsQuery.data?.data.length ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No submissions yet for this form.
          </div>
        ) : (
          submissionsQuery.data.data.map((sub) => (
            <div
              key={sub.id}
              className={`rounded-lg border bg-white p-4 space-y-2 ${
                sub.isRead ? 'border-slate-200' : 'border-[#1F6F4A] ring-1 ring-[#1F6F4A]/30'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  {new Date(sub.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} ·{' '}
                  {sub.emailSent ? 'Email sent' : 'Saved in DB'}
                </span>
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
                    <dd className="text-slate-800">{String(v)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api.js';

interface DashboardResponse {
  data: {
    counts: {
      draftPages: number;
      scheduledPages: number;
      unreadSubmissions: number;
    };
    recentChanges: Array<{
      id: string;
      action: string;
      resource: string;
      summary: string;
      createdAt: string;
      user: { name: string; email: string } | null;
    }>;
  };
}

export function DashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => apiFetch<DashboardResponse>('/api/v1/admin/dashboard'),
  });

  if (isLoading) {
    return <p className="text-sm text-slate-600">Loading dashboard...</p>;
  }
  if (error || !data) {
    return <p className="text-sm text-red-600">Failed to load dashboard.</p>;
  }

  const { counts, recentChanges } = data.data;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#14213D]">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-600">Overview of drafts, inbox, and recent activity.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">Draft Pages</p>
          <p className="mt-2 text-3xl font-bold text-[#14213D]">{counts.draftPages}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">Scheduled Pages</p>
          <p className="mt-2 text-3xl font-bold text-[#14213D]">{counts.scheduledPages}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">Unread Form Submissions</p>
          <p className="mt-2 text-3xl font-bold text-[#1F6F4A]">{counts.unreadSubmissions}</p>
        </div>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-[#14213D]">Recent Changes</h2>
        </div>
        {recentChanges.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">No recent changes recorded.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentChanges.map((item) => (
              <li key={item.id} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-800">{item.summary}</p>
                  <p className="text-xs text-slate-500">
                    {item.user ? `${item.user.name} (${item.user.email})` : 'System'} · {item.action}
                  </p>
                </div>
                <time className="text-xs text-slate-500">
                  {new Date(item.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

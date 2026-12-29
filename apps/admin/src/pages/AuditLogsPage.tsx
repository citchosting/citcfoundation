import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api.js';

interface AuditRow {
  id: string;
  action: string;
  resource: string;
  summary: string;
  ip: string | null;
  createdAt: string;
  user: { name: string; email: string } | null;
}

export function AuditLogsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: () => apiFetch<{ data: AuditRow[] }>('/api/v1/admin/audit-logs?pageSize=50'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#14213D]">Audit Log</h1>
        <p className="mt-1 text-sm text-slate-600">Record of who changed what and when.</p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        {isLoading ? (
          <p className="p-5 text-sm text-slate-600">Loading audit logs...</p>
        ) : !data?.data.length ? (
          <p className="p-5 text-sm text-slate-500">No audit entries yet.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">When (IST)</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.data.map((row) => (
                <tr key={row.id}>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                    {new Date(row.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {row.user ? row.user.email : 'System'}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{row.action}</td>
                  <td className="px-4 py-3 text-slate-800">{row.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

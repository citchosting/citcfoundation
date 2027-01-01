import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api.js';
import { TablePagination, usePagination } from '../components/TablePagination.js';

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
  const [search, setSearch] = useState('');
  const [resourceFilter, setResourceFilter] = useState('ALL');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: () => apiFetch<{ data: AuditRow[] }>('/api/v1/admin/audit-logs?pageSize=200'),
  });

  const rows = (data?.data ?? []).filter((r) => {
    if (resourceFilter !== 'ALL' && r.resource !== resourceFilter) return false;
    if (!search.trim()) return true;
    const text = `${r.action} ${r.resource} ${r.summary} ${r.user?.email ?? ''}`.toLowerCase();
    return text.includes(search.trim().toLowerCase());
  });

  const resources = Array.from(new Set((data?.data ?? []).map((r) => r.resource))).sort();
  const pagination = usePagination(rows, 25);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#14213D]">Audit Log</h1>
        <p className="mt-1 text-sm text-slate-600">Record of who changed what and when.</p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-3">
          <input
            type="search"
            placeholder="Search action, user email, or summary..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              pagination.setPage(1);
            }}
            className="min-w-[200px] flex-1 rounded border border-slate-300 px-3 py-1.5 text-sm"
          />
          <select
            aria-label="Filter by resource"
            value={resourceFilter}
            onChange={(e) => {
              setResourceFilter(e.target.value);
              pagination.setPage(1);
            }}
            className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="ALL">All Resources</option>
            {resources.map((res) => (
              <option key={res} value={res}>
                {res}
              </option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <p className="p-5 text-sm text-slate-600">Loading audit logs...</p>
        ) : !rows.length ? (
          <p className="p-8 text-center text-sm text-slate-500">No audit entries match your filters.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="w-12 px-4 py-3">#</th>
                    <th className="px-4 py-3">When (IST)</th>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagination.pagedItems.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {pagination.startIndex + idx + 1}
                      </td>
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

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PERMISSION_GROUPS,
  getDefaultPermissions,
  resolveEffectivePermissions,
  type CustomPermissions,
  type Permission,
  type Role,
} from '@citcf/shared';
import { apiFetch } from '../lib/api.js';
import { useAuth } from '../contexts/AuthContext.js';
import { TablePagination, usePagination } from '../components/TablePagination.js';

interface UserRow {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  customPermissions: CustomPermissions | null;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

function buildCustomOverrides(role: Role, selected: Set<Permission>): CustomPermissions | null {
  const defaults = new Set(getDefaultPermissions(role));
  const grant: Permission[] = [];
  const revoke: Permission[] = [];
  for (const p of selected) {
    if (!defaults.has(p)) grant.push(p);
  }
  for (const p of defaults) {
    if (!selected.has(p)) revoke.push(p);
  }
  if (grant.length === 0 && revoke.length === 0) return null;
  return { grant, revoke };
}

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | Role>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE' | 'LOCKED'>('ALL');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('EDITOR');
  const [isActive, setIsActive] = useState(true);
  const [selectedPerms, setSelectedPerms] = useState<Set<Permission>>(
    () => new Set(getDefaultPermissions('EDITOR')),
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiFetch<{ data: UserRow[] }>('/api/v1/admin/users'),
  });

  const openCreate = () => {
    setEditingUser(null);
    setName('');
    setEmail('');
    setPassword('');
    setRole('EDITOR');
    setIsActive(true);
    setSelectedPerms(new Set(getDefaultPermissions('EDITOR')));
    setFormError(null);
    setEditorOpen(true);
  };

  const openEdit = (u: UserRow) => {
    setEditingUser(u);
    setName(u.name);
    setEmail(u.email);
    setPassword('');
    setRole(u.role);
    setIsActive(u.isActive);
    setSelectedPerms(new Set(resolveEffectivePermissions(u.role, u.customPermissions)));
    setFormError(null);
    setEditorOpen(true);
  };

  const handleRoleChange = (nextRole: Role) => {
    setRole(nextRole);
    setSelectedPerms(new Set(getDefaultPermissions(nextRole)));
  };

  const togglePerm = (perm: Permission) => {
    setSelectedPerms((prev) => {
      const next = new Set(prev);
      if (next.has(perm)) next.delete(perm);
      else next.add(perm);
      return next;
    });
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const customPermissions = buildCustomOverrides(role, selectedPerms);
      if (editingUser) {
        const body: Record<string, unknown> = {
          name,
          role,
          isActive,
          customPermissions,
        };
        if (password.trim()) body.password = password;
        return apiFetch(`/api/v1/admin/users/${editingUser.id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      }
      return apiFetch('/api/v1/admin/users', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, role, isActive, customPermissions }),
      });
    },
    onSuccess: () => {
      setStatusMsg(editingUser ? `Updated ${email}` : `Created user ${email}`);
      setEditorOpen(false);
      setEditingUser(null);
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : 'Failed to save user');
    },
  });

  const quickUpdateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      apiFetch(`/api/v1/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });

  const revokeSessionsMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/admin/users/${id}/revoke-sessions`, { method: 'POST' }),
    onSuccess: () => setStatusMsg('Revoked all active sessions for user'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/admin/users/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setStatusMsg('User deleted');
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    saveMutation.mutate();
  };

  const now = Date.now();
  const filteredUsers = (data?.data ?? []).filter((u) => {
    const isLocked = Boolean(u.lockedUntil && new Date(u.lockedUntil).getTime() > now);
    if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
    if (statusFilter === 'ACTIVE' && !u.isActive) return false;
    if (statusFilter === 'INACTIVE' && u.isActive) return false;
    if (statusFilter === 'LOCKED' && !isLocked) return false;
    if (!search.trim()) return true;
    return `${u.name} ${u.email}`.toLowerCase().includes(search.trim().toLowerCase());
  });
  const pagination = usePagination(filteredUsers, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">Users &amp; Permissions</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create accounts, assign roles, customize per-user permissions, unlock accounts, and manage sessions.
          </p>
        </div>
        {!editorOpen && (
          <button
            type="button"
            onClick={openCreate}
            className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#195a3c]"
          >
            + Add User
          </button>
        )}
      </div>

      {statusMsg && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-[#1F6F4A]">
          {statusMsg}
        </div>
      )}

      {editorOpen ? (
        <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                ← Back to Users
              </button>
              <h2 className="text-base font-bold text-[#14213D]">
                {editingUser ? `Edit User: ${editingUser.email}` : 'Create New User'}
              </h2>
            </div>
            {editingUser && editingUser.id !== currentUser?.id && (
              <div className="flex flex-wrap gap-2">
                {editingUser.lockedUntil && new Date(editingUser.lockedUntil).getTime() > now && (
                  <button
                    type="button"
                    onClick={() =>
                      quickUpdateMutation.mutate({ id: editingUser.id, body: { unlock: true } })
                    }
                    className="rounded border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    Unlock Account
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => revokeSessionsMutation.mutate(editingUser.id)}
                  className="rounded border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Sign Out All Sessions
                </button>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-6 p-5 text-sm">
            {formError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {formError}
              </div>
            )}

            {/* Account Details */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Email Address *</label>
                <input
                  type="email"
                  required
                  disabled={Boolean(editingUser)}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {editingUser ? 'New Password (leave blank to keep)' : 'Password (12+ chars) *'}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  minLength={12}
                  placeholder={editingUser ? '••••••••••••' : 'Minimum 12 characters'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Base Role</label>
                <select
                  value={role}
                  disabled={editingUser?.id === currentUser?.id}
                  onChange={(e) => handleRoleChange(e.target.value as Role)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="SUPER_ADMIN">Super Admin (Full Access)</option>
                  <option value="EDITOR">Editor</option>
                  <option value="AUTHOR">Author</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                disabled={editingUser?.id === currentUser?.id}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Account is active (user can sign in)
            </label>

            {/* Granular Permissions Matrix */}
            <div className="space-y-4 border-t border-slate-200 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#14213D]">
                    Permissions ({selectedPerms.size} enabled)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Defaults are pre-selected for the chosen role. Check or uncheck any permission to customize access for this user.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPerms(new Set(getDefaultPermissions(role)))}
                  className="rounded border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Reset to {role.replace('_', ' ')} Defaults
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {PERMISSION_GROUPS.map((grp) => (
                  <div
                    key={grp.group}
                    className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 space-y-2"
                  >
                    <p className="text-xs font-bold uppercase tracking-wide text-[#14213D]">
                      {grp.group}
                    </p>
                    <div className="space-y-1.5">
                      {grp.items.map((item) => {
                        const checked = selectedPerms.has(item.key);
                        const isSelfProtected =
                          editingUser?.id === currentUser?.id &&
                          (item.key === 'users.read' || item.key === 'users.write');
                        return (
                          <label
                            key={item.key}
                            className="flex items-center gap-2 text-xs text-slate-700"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isSelfProtected}
                              onChange={() => togglePerm(item.key)}
                            />
                            <span>{item.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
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
                className="rounded-md bg-[#1F6F4A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#195a3c] disabled:opacity-60"
              >
                {saveMutation.isPending ? 'Saving...' : editingUser ? 'Save User & Permissions' : 'Create User'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-3">
            <input
              type="search"
              placeholder="Search users by name or email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                pagination.setPage(1);
              }}
              className="min-w-[200px] flex-1 rounded border border-slate-300 px-3 py-1.5 text-sm"
            />
            <select
              aria-label="Filter users by role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as 'ALL' | Role);
                pagination.setPage(1);
              }}
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm"
            >
              <option value="ALL">All Roles</option>
              <option value="SUPER_ADMIN">Super Admin</option>
              <option value="EDITOR">Editor</option>
              <option value="AUTHOR">Author</option>
            </select>
            <select
              aria-label="Filter users by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE' | 'LOCKED');
                pagination.setPage(1);
              }}
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="LOCKED">Locked Out</option>
            </select>
          </div>

          {isLoading ? (
            <p className="p-5 text-sm text-slate-600">Loading users...</p>
          ) : !filteredUsers.length ? (
            <p className="p-8 text-center text-sm text-slate-500">No users match your filters.</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
                    <tr>
                      <th className="w-12 px-4 py-3">#</th>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Role &amp; Permissions</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Last Login</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagination.pagedItems.map((u, idx) => {
                      const isLocked = Boolean(u.lockedUntil && new Date(u.lockedUntil).getTime() > now);
                      const hasOverrides = Boolean(
                        u.customPermissions &&
                          ((u.customPermissions.grant?.length ?? 0) > 0 ||
                            (u.customPermissions.revoke?.length ?? 0) > 0),
                      );
                      return (
                        <tr key={u.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 text-xs text-slate-500">
                            {pagination.startIndex + idx + 1}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{u.name}</p>
                            <p className="text-xs text-slate-500">{u.email}</p>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-[#14213D]">
                                {u.role.replace('_', ' ')}
                              </span>
                              {hasOverrides && (
                                <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                                  Custom
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                disabled={u.id === currentUser?.id}
                                onClick={() =>
                                  quickUpdateMutation.mutate({
                                    id: u.id,
                                    body: { isActive: !u.isActive },
                                  })
                                }
                                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                  u.isActive
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-slate-200 text-slate-700'
                                }`}
                              >
                                {u.isActive ? 'Active' : 'Inactive'}
                              </button>
                              {isLocked && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    quickUpdateMutation.mutate({
                                      id: u.id,
                                      body: { unlock: true },
                                    })
                                  }
                                  className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700 hover:bg-red-200"
                                >
                                  Locked · Unlock
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                            {u.lastLoginAt
                              ? new Date(u.lastLoginAt).toLocaleString('en-IN', {
                                  timeZone: 'Asia/Kolkata',
                                })
                              : 'Never'}
                          </td>
                          <td className="space-x-3 whitespace-nowrap px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => openEdit(u)}
                              className="text-xs font-semibold text-[#14213D] hover:underline"
                            >
                              Edit / Permissions
                            </button>
                            {u.id !== currentUser?.id && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Delete user ${u.email}?`)) {
                                    deleteMutation.mutate(u.id);
                                  }
                                }}
                                className="text-xs font-medium text-red-600 hover:underline"
                              >
                                Delete
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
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
      )}
    </div>
  );
}

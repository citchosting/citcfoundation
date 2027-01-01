import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hasPermission } from '@citcf/shared';
import { apiFetch } from '../lib/api.js';
import { useAuth } from '../contexts/AuthContext.js';
import { TiptapEditor } from '../components/TiptapEditor.js';
import { MediaPickerField } from '../components/editor/MediaPickerModal.js';
import { TablePagination, usePagination } from '../components/TablePagination.js';

type Tab = 'programs' | 'posts' | 'events' | 'team' | 'testimonials' | 'partners' | 'documents';

interface ContentRow {
  id: string;
  title?: string;
  slug?: string;
  name?: string;
  summary?: string;
  excerpt?: string;
  body?: string;
  venue?: string;
  startAt?: string;
  roleTitle?: string;
  group?: 'TEAM' | 'TRUSTEE';
  bio?: string;
  quote?: string;
  authorName?: string;
  authorRole?: string;
  consentOnFile?: boolean;
  websiteUrl?: string | null;
  category?: string | { id: string; name: string } | null;
  categoryId?: string | null;
  fiscalYear?: string | null;
  coverMediaId?: string | null;
  photoMediaId?: string | null;
  logoMediaId?: string | null;
  mediaId?: string;
  sortOrder?: number;
  status: string;
}

interface FormState {
  title: string;
  slug: string;
  summary: string;
  excerpt: string;
  body: string;
  venue: string;
  startAt: string;
  name: string;
  roleTitle: string;
  group: 'TEAM' | 'TRUSTEE';
  bio: string;
  quote: string;
  authorName: string;
  authorRole: string;
  consentOnFile: boolean;
  websiteUrl: string;
  docCategory: 'ANNUAL_REPORT' | 'CERTIFICATE' | 'POLICY' | 'OTHER';
  fiscalYear: string;
  categoryId: string;
  mediaId: string | null;
  sortOrder: number;
}

const EMPTY_FORM: FormState = {
  title: '',
  slug: '',
  summary: '',
  excerpt: '',
  body: '',
  venue: '',
  startAt: new Date(Date.now() + 86400000 * 7).toISOString().slice(0, 16),
  name: '',
  roleTitle: '',
  group: 'TEAM',
  bio: '',
  quote: '',
  authorName: '',
  authorRole: '',
  consentOnFile: false,
  websiteUrl: '',
  docCategory: 'ANNUAL_REPORT',
  fiscalYear: '',
  categoryId: '',
  mediaId: null,
  sortOrder: 0,
};

const TAB_LABELS: Record<Tab, string> = {
  programs: 'Programs',
  posts: 'News & Posts',
  events: 'Events',
  team: 'Team & Trustees',
  testimonials: 'Testimonials',
  partners: 'Partners',
  documents: 'Documents',
};

function slugifyTitle(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getPublicUrlPrefix(tab: Tab): string {
  if (tab === 'programs') return '/programs/';
  if (tab === 'posts') return '/news/';
  if (tab === 'events') return '/events/';
  return '/';
}

function rowToForm(tab: Tab, row: ContentRow): FormState {
  return {
    ...EMPTY_FORM,
    title: row.title ?? '',
    slug: row.slug ?? '',
    summary: row.summary ?? '',
    excerpt: row.excerpt ?? '',
    body: row.body ?? '',
    venue: row.venue ?? '',
    startAt: row.startAt ? new Date(row.startAt).toISOString().slice(0, 16) : EMPTY_FORM.startAt,
    name: row.name ?? '',
    roleTitle: row.roleTitle ?? '',
    group: row.group ?? 'TEAM',
    bio: row.bio ?? '',
    quote: row.quote ?? '',
    authorName: row.authorName ?? '',
    authorRole: row.authorRole ?? '',
    consentOnFile: Boolean(row.consentOnFile),
    websiteUrl: row.websiteUrl ?? '',
    docCategory:
      typeof row.category === 'string'
        ? (row.category as FormState['docCategory'])
        : 'ANNUAL_REPORT',
    fiscalYear: row.fiscalYear ?? '',
    categoryId: row.categoryId ?? '',
    mediaId:
      tab === 'programs' || tab === 'posts'
        ? row.coverMediaId ?? null
        : tab === 'team' || tab === 'testimonials'
          ? row.photoMediaId ?? null
          : tab === 'partners'
            ? row.logoMediaId ?? null
            : tab === 'documents'
              ? row.mediaId ?? null
              : null,
    sortOrder: row.sortOrder ?? 0,
  };
}

export function ContentPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('programs');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DRAFT' | 'PUBLISHED'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [newCatName, setNewCatName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canWrite = user ? hasPermission(user.role, 'content.write') : false;
  const canPublish = user ? hasPermission(user.role, 'content.publish') : false;
  const canDelete = user ? hasPermission(user.role, 'content.delete') : false;

  const listQuery = useQuery({
    queryKey: ['admin-content', tab],
    queryFn: () => apiFetch<{ data: ContentRow[] }>(`/api/v1/admin/content/${tab}`),
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin-content', 'categories'],
    enabled: tab === 'posts',
    queryFn: () => apiFetch<{ data: Array<{ id: string; name: string }> }>('/api/v1/admin/content/categories'),
  });

  const addCategoryMutation = useMutation({
    mutationFn: (name: string) =>
      apiFetch<{ data: { id: string; name: string } }>('/api/v1/admin/content/categories', {
        method: 'POST',
        body: JSON.stringify({ name }),
      }),
    onSuccess: (res) => {
      setNewCatName('');
      setForm((prev) => ({ ...prev, categoryId: res.data.id }));
      void queryClient.invalidateQueries({ queryKey: ['admin-content', 'categories'] });
    },
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      let body: Record<string, unknown> = {};
      if (tab === 'programs') {
        body = {
          title: form.title,
          slug: form.slug || undefined,
          summary: form.summary,
          body: form.body,
          coverMediaId: form.mediaId,
          sortOrder: Number(form.sortOrder) || 0,
        };
      } else if (tab === 'posts') {
        body = {
          title: form.title,
          slug: form.slug || undefined,
          excerpt: form.excerpt,
          body: form.body,
          coverMediaId: form.mediaId,
          categoryId: form.categoryId || null,
        };
      } else if (tab === 'events') {
        body = {
          title: form.title,
          slug: form.slug || undefined,
          summary: form.summary,
          body: form.body,
          venue: form.venue,
          startAt: new Date(form.startAt).toISOString(),
        };
      } else if (tab === 'team') {
        body = {
          name: form.name,
          roleTitle: form.roleTitle || 'Member',
          group: form.group,
          bio: form.bio,
          photoMediaId: form.mediaId,
          sortOrder: Number(form.sortOrder) || 0,
        };
      } else if (tab === 'testimonials') {
        body = {
          quote: form.quote,
          authorName: form.authorName || 'Community Member',
          authorRole: form.authorRole,
          photoMediaId: form.mediaId,
          consentOnFile: form.consentOnFile,
          sortOrder: Number(form.sortOrder) || 0,
        };
      } else if (tab === 'partners') {
        body = {
          name: form.name,
          websiteUrl: form.websiteUrl.trim() || null,
          logoMediaId: form.mediaId,
          sortOrder: Number(form.sortOrder) || 0,
        };
      } else if (tab === 'documents') {
        if (!form.mediaId) throw new Error('Please select a PDF file from the Media Library.');
        body = {
          title: form.title,
          category: form.docCategory,
          fiscalYear: form.fiscalYear.trim() || null,
          mediaId: form.mediaId,
          sortOrder: Number(form.sortOrder) || 0,
        };
      }

      if (editingId) {
        return apiFetch(`/api/v1/admin/content/${tab}/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      }
      return apiFetch(`/api/v1/admin/content/${tab}`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      setModalOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-content', tab] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Save failed'),
  });

  const publishMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'publish' | 'unpublish' }) =>
      apiFetch(`/api/v1/admin/content/${tab}/${id}/${action}`, { method: 'POST' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-content', tab] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/admin/content/${tab}/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-content', tab] }),
  });

  const openCreate = () => {
    setEditingId(null);
    setSlugTouched(false);
    setForm(EMPTY_FORM);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (row: ContentRow) => {
    setEditingId(row.id);
    setSlugTouched(true);
    setForm(rowToForm(tab, row));
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    saveMutation.mutate();
  };

  const rows = (listQuery.data?.data ?? []).filter((r) => {
    if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const text = `${r.title ?? ''} ${r.name ?? ''} ${r.quote ?? ''} ${r.venue ?? ''} ${r.authorName ?? ''}`.toLowerCase();
    return text.includes(search.trim().toLowerCase());
  });
  const pagination = usePagination(rows, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">NGO Content</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, edit, publish, and organize all programs, news, events, team members, testimonials, partners, and documents.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={openCreate}
            className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#195a3c]"
          >
            + Add {TAB_LABELS[tab].replace(/s$/, '')}
          </button>
        )}
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {(Object.keys(TAB_LABELS) as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setTab(t);
              setSearch('');
              setStatusFilter('ALL');
              setModalOpen(false);
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === t
                ? 'bg-[#14213D] text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {/* In-Page Create / Edit Form OR Table View */}
      {modalOpen ? (
        <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                ← Back to {TAB_LABELS[tab]}
              </button>
              <h2 className="text-base font-bold text-[#14213D]">
                {editingId ? `Edit ${TAB_LABELS[tab].replace(/s$/, '')}` : `Add ${TAB_LABELS[tab].replace(/s$/, '')}`}
              </h2>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 p-5 text-sm">
              {errorMsg && (
                <div role="alert" className="rounded bg-red-50 px-3 py-2 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              {/* PROGRAMS */}
              {tab === 'programs' && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Title *</label>
                      <input
                        type="text"
                        required
                        value={form.title}
                        onChange={(e) => {
                          const nextTitle = e.target.value;
                          setForm((prev) => ({
                            ...prev,
                            title: nextTitle,
                            slug: !slugTouched ? slugifyTitle(nextTitle) : prev.slug,
                          }));
                        }}
                        className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        URL Slug ({getPublicUrlPrefix(tab)}...)
                      </label>
                      <input
                        type="text"
                        value={form.slug}
                        onChange={(e) => {
                          setSlugTouched(true);
                          setForm({ ...form, slug: e.target.value });
                        }}
                        className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Summary</label>
                    <textarea
                      rows={2}
                      value={form.summary}
                      onChange={(e) => setForm({ ...form, summary: e.target.value })}
                      className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                    />
                  </div>
                  <MediaPickerField
                    label="Cover Image"
                    accept="image"
                    value={form.mediaId}
                    onChange={(mediaId) => setForm({ ...form, mediaId })}
                  />
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Program Details</label>
                    <TiptapEditor value={form.body} onChange={(body) => setForm({ ...form, body })} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Sort Order</label>
                    <input
                      type="number"
                      value={form.sortOrder}
                      onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                      className="mt-1 w-28 rounded border border-slate-300 px-3 py-1.5"
                    />
                  </div>
                </>
              )}

              {/* POSTS */}
              {tab === 'posts' && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Title *</label>
                      <input
                        type="text"
                        required
                        value={form.title}
                        onChange={(e) => {
                          const nextTitle = e.target.value;
                          setForm((prev) => ({
                            ...prev,
                            title: nextTitle,
                            slug: !slugTouched ? slugifyTitle(nextTitle) : prev.slug,
                          }));
                        }}
                        className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        URL Slug ({getPublicUrlPrefix(tab)}...)
                      </label>
                      <input
                        type="text"
                        value={form.slug}
                        onChange={(e) => {
                          setSlugTouched(true);
                          setForm({ ...form, slug: e.target.value });
                        }}
                        className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Category</label>
                      <select
                        value={form.categoryId}
                        onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-1.5"
                      >
                        <option value="">Uncategorized</option>
                        {categoriesQuery.data?.data.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">New Category</label>
                      <div className="mt-1 flex gap-2">
                        <input
                          type="text"
                          placeholder="Category name"
                          value={newCatName}
                          onChange={(e) => setNewCatName(e.target.value)}
                          className="min-w-0 flex-1 rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (newCatName.trim()) addCategoryMutation.mutate(newCatName.trim());
                          }}
                          className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Excerpt</label>
                    <textarea
                      rows={2}
                      value={form.excerpt}
                      onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                      className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                    />
                  </div>
                  <MediaPickerField
                    label="Cover Image"
                    accept="image"
                    value={form.mediaId}
                    onChange={(mediaId) => setForm({ ...form, mediaId })}
                  />
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Article Body</label>
                    <TiptapEditor value={form.body} onChange={(body) => setForm({ ...form, body })} />
                  </div>
                </>
              )}

              {/* EVENTS */}
              {tab === 'events' && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Event Title *</label>
                      <input
                        type="text"
                        required
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Start Date & Time *</label>
                      <input
                        type="datetime-local"
                        required
                        value={form.startAt}
                        onChange={(e) => setForm({ ...form, startAt: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Venue</label>
                    <input
                      type="text"
                      value={form.venue}
                      onChange={(e) => setForm({ ...form, venue: e.target.value })}
                      className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Summary</label>
                    <textarea
                      rows={2}
                      value={form.summary}
                      onChange={(e) => setForm({ ...form, summary: e.target.value })}
                      className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Event Details</label>
                    <TiptapEditor value={form.body} onChange={(body) => setForm({ ...form, body })} />
                  </div>
                </>
              )}

              {/* TEAM */}
              {tab === 'team' && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Full Name *</label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Role Title *</label>
                      <input
                        type="text"
                        required
                        value={form.roleTitle}
                        onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Group</label>
                      <select
                        value={form.group}
                        onChange={(e) => setForm({ ...form, group: e.target.value as 'TEAM' | 'TRUSTEE' })}
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-1.5"
                      >
                        <option value="TEAM">Team</option>
                        <option value="TRUSTEE">Trustee</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Sort Order</label>
                      <input
                        type="number"
                        value={form.sortOrder}
                        onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                        className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                      />
                    </div>
                  </div>
                  <MediaPickerField
                    label="Photo"
                    accept="image"
                    value={form.mediaId}
                    onChange={(mediaId) => setForm({ ...form, mediaId })}
                  />
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Bio</label>
                    <textarea
                      rows={3}
                      value={form.bio}
                      onChange={(e) => setForm({ ...form, bio: e.target.value })}
                      className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                    />
                  </div>
                </>
              )}

              {/* TESTIMONIALS */}
              {tab === 'testimonials' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Quote *</label>
                    <textarea
                      rows={3}
                      required
                      value={form.quote}
                      onChange={(e) => setForm({ ...form, quote: e.target.value })}
                      className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Author Name *</label>
                      <input
                        type="text"
                        required
                        value={form.authorName}
                        onChange={(e) => setForm({ ...form, authorName: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Author Role</label>
                      <input
                        type="text"
                        value={form.authorRole}
                        onChange={(e) => setForm({ ...form, authorRole: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                      />
                    </div>
                  </div>
                  <MediaPickerField
                    label="Author Photo"
                    accept="image"
                    value={form.mediaId}
                    onChange={(mediaId) => setForm({ ...form, mediaId })}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={form.consentOnFile}
                        onChange={(e) => setForm({ ...form, consentOnFile: e.target.checked })}
                      />
                      Consent on file from speaker
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-medium text-slate-700">Sort Order</label>
                      <input
                        type="number"
                        value={form.sortOrder}
                        onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                        className="w-24 rounded border border-slate-300 px-2.5 py-1"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* PARTNERS */}
              {tab === 'partners' && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Partner Name *</label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Website URL</label>
                      <input
                        type="url"
                        placeholder="https://..."
                        value={form.websiteUrl}
                        onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                      />
                    </div>
                  </div>
                  <MediaPickerField
                    label="Partner Logo"
                    accept="image"
                    value={form.mediaId}
                    onChange={(mediaId) => setForm({ ...form, mediaId })}
                  />
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Sort Order</label>
                    <input
                      type="number"
                      value={form.sortOrder}
                      onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                      className="mt-1 w-28 rounded border border-slate-300 px-3 py-1.5"
                    />
                  </div>
                </>
              )}

              {/* DOCUMENTS */}
              {tab === 'documents' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Document Title *</label>
                    <input
                      type="text"
                      required
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Category</label>
                      <select
                        value={form.docCategory}
                        onChange={(e) =>
                          setForm({ ...form, docCategory: e.target.value as FormState['docCategory'] })
                        }
                        className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-1.5"
                      >
                        <option value="ANNUAL_REPORT">Annual Report</option>
                        <option value="CERTIFICATE">Certificate</option>
                        <option value="POLICY">Policy</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Fiscal Year</label>
                      <input
                        type="text"
                        placeholder="e.g. 2025-26"
                        value={form.fiscalYear}
                        onChange={(e) => setForm({ ...form, fiscalYear: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Sort Order</label>
                      <input
                        type="number"
                        value={form.sortOrder}
                        onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                        className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5"
                      />
                    </div>
                  </div>
                  <MediaPickerField
                    label="PDF Document *"
                    accept="pdf"
                    value={form.mediaId}
                    onChange={(mediaId) => setForm({ ...form, mediaId })}
                  />
                </>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-md border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="rounded-md bg-[#1F6F4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#195a3c] disabled:opacity-60"
                >
                  {saveMutation.isPending ? 'Saving...' : editingId ? 'Save Changes' : 'Create'}
                </button>
              </div>
            </form>
        </div>
      ) : (
        <>
          {/* Search & Status Filter Bar */}
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
            <input
              type="search"
              placeholder={`Search ${TAB_LABELS[tab].toLowerCase()}...`}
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

          {/* Content Table */}
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            {listQuery.isLoading ? (
              <p className="p-5 text-sm text-slate-600">Loading...</p>
            ) : !rows.length ? (
              <p className="p-8 text-center text-sm text-slate-500">
                No {TAB_LABELS[tab].toLowerCase()} match your filters.
              </p>
            ) : (
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="w-12 px-4 py-3">#</th>
                    <th className="px-4 py-3">Item</th>
                    <th className="px-4 py-3">Details</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagination.pagedItems.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {pagination.startIndex + idx + 1}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        <div className="max-w-md truncate">{row.title || row.name || row.quote}</div>
                        {row.slug && (
                          <div className="text-xs font-normal text-slate-500">
                            {getPublicUrlPrefix(tab)}
                            {row.slug}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {tab === 'programs' && (row.summary || '—')}
                        {tab === 'posts' && (
                          <span>
                            {typeof row.category === 'object' && row.category ? `${row.category.name} · ` : ''}
                            {row.excerpt || '—'}
                          </span>
                        )}
                        {tab === 'events' && (
                          <span>
                            {row.venue || 'TBA'} ·{' '}
                            {row.startAt ? new Date(row.startAt).toLocaleDateString('en-IN') : ''}
                          </span>
                        )}
                        {tab === 'team' && `${row.roleTitle ?? ''} (${row.group ?? 'TEAM'})`}
                        {tab === 'testimonials' &&
                          `${row.authorName ?? ''} ${row.consentOnFile ? '· Consent ✓' : '· No consent'}`}
                        {tab === 'partners' && (row.websiteUrl || 'No website')}
                        {tab === 'documents' &&
                          `${typeof row.category === 'string' ? row.category : 'DOC'}${
                            row.fiscalYear ? ` · ${row.fiscalYear}` : ''
                          }`}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            row.status === 'PUBLISHED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="space-x-3 whitespace-nowrap px-4 py-3 text-right">
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => openEdit(row)}
                            className="text-xs font-semibold text-[#14213D] hover:underline"
                          >
                            Edit
                          </button>
                        )}
                        {canPublish &&
                          (row.status !== 'PUBLISHED' ? (
                            <button
                              type="button"
                              onClick={() => publishMutation.mutate({ id: row.id, action: 'publish' })}
                              className="text-xs font-semibold text-[#1F6F4A] hover:underline"
                            >
                              Publish
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => publishMutation.mutate({ id: row.id, action: 'unpublish' })}
                              className="text-xs font-medium text-amber-700 hover:underline"
                            >
                              Unpublish
                            </button>
                          ))}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm('Delete this item?')) deleteMutation.mutate(row.id);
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

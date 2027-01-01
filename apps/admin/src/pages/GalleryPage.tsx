import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hasPermission } from '@citcf/shared';
import { apiFetch } from '../lib/api.js';
import { useAuth } from '../contexts/AuthContext.js';

interface AlbumSummary {
  id: string;
  title: string;
  slug: string;
  description: string;
  status: string;
  eventDate: string | null;
  location: string | null;
  coverMedia: { variants: { thumb?: string } } | null;
  _count: { items: number };
}

function slugifyTitle(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function GalleryPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DRAFT' | 'PUBLISHED'>('ALL');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [location, setLocation] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const canWrite = user ? hasPermission(user.role, 'albums.write') : false;
  const canPublish = user ? hasPermission(user.role, 'albums.publish') : false;
  const canDelete = user ? hasPermission(user.role, 'albums.delete') : false;

  const { data, isLoading } = useQuery({
    queryKey: ['admin-albums'],
    queryFn: () => apiFetch<{ data: AlbumSummary[] }>('/api/v1/admin/albums'),
  });

  const resetForm = () => {
    setEditingId(null);
    setSlugTouched(false);
    setTitle('');
    setSlug('');
    setLocation('');
    setEventDate('');
    setDescription('');
    setError(null);
  };

  const openCreate = () => {
    resetForm();
    setEditorOpen(true);
  };

  const openEdit = (album: AlbumSummary) => {
    setEditingId(album.id);
    setSlugTouched(true);
    setTitle(album.title);
    setSlug(album.slug);
    setLocation(album.location ?? '');
    setEventDate(album.eventDate ? new Date(album.eventDate).toISOString().slice(0, 10) : '');
    setDescription(album.description ?? '');
    setError(null);
    setEditorOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        title,
        slug: slug || undefined,
        description,
        location: location || null,
        eventDate: eventDate ? new Date(eventDate).toISOString() : null,
      };
      if (editingId) {
        return apiFetch(`/api/v1/admin/albums/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      }
      return apiFetch('/api/v1/admin/albums', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      setEditorOpen(false);
      resetForm();
      void queryClient.invalidateQueries({ queryKey: ['admin-albums'] });
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Failed to save album'),
  });

  const publishMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'publish' | 'unpublish' }) =>
      apiFetch(`/api/v1/admin/albums/${id}/${action}`, { method: 'POST' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-albums'] }),
    onError: (err) => setError(err instanceof Error ? err.message : 'Publish failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/admin/albums/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-albums'] }),
  });

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  const albums = (data?.data ?? []).filter((a) => {
    if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
    if (!search.trim()) return true;
    return `${a.title} ${a.location ?? ''} ${a.slug}`.toLowerCase().includes(search.trim().toLowerCase());
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">Gallery Albums</h1>
          <p className="mt-1 text-sm text-slate-600">
            Organize event and program photographs into public albums.
          </p>
        </div>
        {canWrite && !editorOpen && (
          <button
            type="button"
            onClick={openCreate}
            className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#195a3c]"
          >
            + Create Album
          </button>
        )}
      </div>

      {error && <div className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      {editorOpen ? (
        <div className="rounded-lg border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-3.5">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              ← Back to Albums
            </button>
            <h2 className="text-base font-bold text-[#14213D]">
              {editingId ? 'Edit Album Details' : 'Create New Album'}
            </h2>
          </div>

          <form onSubmit={handleSave} className="space-y-4 p-5 text-sm">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Album Title *</label>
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
                <label className="block text-xs font-medium text-slate-700">URL Slug (/gallery/...)</label>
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
                <label className="block text-xs font-medium text-slate-700">Location (optional)</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Event Date</label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
              />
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
                {saveMutation.isPending ? 'Saving...' : editingId ? 'Save Changes' : 'Create Album'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
            <input
              type="search"
              placeholder="Search albums by title or location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-w-[200px] flex-1 rounded border border-slate-300 px-3 py-1.5 text-sm"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'DRAFT' | 'PUBLISHED')}
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm"
              aria-label="Filter albums by status"
            >
              <option value="ALL">All Statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
            </select>
          </div>

          {isLoading ? (
            <p className="text-sm text-slate-600">Loading albums...</p>
          ) : !albums.length ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              No albums match your filters.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {albums.map((album) => (
                <div key={album.id} className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <div className="relative h-32 w-full overflow-hidden bg-slate-100">
                    {album.coverMedia?.variants.thumb ? (
                      <img
                        src={album.coverMedia.variants.thumb}
                        alt={album.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs font-medium text-slate-400">
                        No Cover
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-2 space-y-1.5">
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-1.5">
                        <h2 className="truncate text-xs font-semibold text-[#14213D]">{album.title}</h2>
                        <span
                          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                            album.status === 'PUBLISHED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {album.status}
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-slate-500">
                        {album._count.items} photo(s){album.location ? ` · ${album.location}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-2 text-[11px]">
                      <Link to={`/gallery/${album.id}`} className="font-semibold text-[#1F6F4A] hover:underline">
                        Photos →
                      </Link>
                      <div className="flex items-center gap-2">
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => openEdit(album)}
                            className="font-medium text-[#14213D] hover:underline"
                          >
                            Edit
                          </button>
                        )}
                        {canPublish &&
                          (album.status !== 'PUBLISHED' ? (
                            <button
                              type="button"
                              onClick={() => publishMutation.mutate({ id: album.id, action: 'publish' })}
                              className="font-medium text-[#1F6F4A] hover:underline"
                            >
                              Publish
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => publishMutation.mutate({ id: album.id, action: 'unpublish' })}
                              className="font-medium text-amber-700 hover:underline"
                            >
                              Unpublish
                            </button>
                          ))}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete album "${album.title}"?`)) {
                                deleteMutation.mutate(album.id);
                              }
                            }}
                            className="text-red-600 hover:underline"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

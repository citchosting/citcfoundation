import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api.js';

interface AlbumSummary {
  id: string;
  title: string;
  slug: string;
  status: string;
  eventDate: string | null;
  location: string | null;
  coverMedia: { variants: { thumb?: string } } | null;
  _count: { items: number };
}

export function GalleryPage() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-albums'],
    queryFn: () => apiFetch<{ data: AlbumSummary[] }>('/api/v1/admin/albums'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/admin/albums', {
        method: 'POST',
        body: JSON.stringify({
          title,
          location: location || null,
          eventDate: eventDate ? new Date(eventDate).toISOString() : null,
        }),
      }),
    onSuccess: () => {
      setTitle('');
      setLocation('');
      setEventDate('');
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-albums'] });
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Failed to create album'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/admin/albums/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-albums'] }),
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#14213D]">Gallery Albums</h1>
        <p className="mt-1 text-sm text-slate-600">
          Organize event and program photographs into public albums.
        </p>
      </div>

      <form onSubmit={handleCreate} className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
        <p className="text-sm font-semibold text-[#14213D]">Create Album</p>
        {error && <div className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        <div className="grid gap-3 sm:grid-cols-4">
          <input
            type="text"
            required
            placeholder="Album title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Location (optional)"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="rounded border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            className="rounded border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white hover:bg-[#195a3c]"
          >
            Create Album
          </button>
        </div>
      </form>

      {isLoading ? (
        <p className="text-sm text-slate-600">Loading albums...</p>
      ) : !data?.data.length ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No albums created yet.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.data.map((album) => (
            <div key={album.id} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="aspect-[16/10] bg-slate-100">
                {album.coverMedia?.variants.thumb && (
                  <img
                    src={album.coverMedia.variants.thumb}
                    alt={album.title}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-[#14213D]">{album.title}</h2>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                    {album.status}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {album._count.items} photo(s){album.location ? ` · ${album.location}` : ''}
                </p>
                <div className="flex items-center justify-between pt-2 text-xs">
                  <Link to={`/gallery/${album.id}`} className="font-semibold text-[#1F6F4A] hover:underline">
                    Manage Photos →
                  </Link>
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
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

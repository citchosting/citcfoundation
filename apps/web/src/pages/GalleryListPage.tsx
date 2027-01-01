import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { SiteLayout } from '../components/SiteLayout.js';
import { usePageMeta } from '../lib/usePageMeta.js';

interface PublicAlbumsResponse {
  data: {
    albums: Array<{
      id: string;
      title: string;
      slug: string;
      eventDate: string | null;
      location: string | null;
      coverMedia: { variants: { medium?: string }; altText: string } | null;
      program: { id: string; title: string } | null;
      _count: { items: number };
    }>;
    programs: Array<{ id: string; title: string }>;
  };
  meta: { page: number; pageSize: number; total: number };
}

export function GalleryListPage() {
  usePageMeta({ title: 'Photo Gallery', description: 'Photos from CITC Foundation community programs and events.' });
  const [year, setYear] = useState('');
  const [programId, setProgramId] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['public-albums', year, programId, page],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: '12' });
      if (year) qs.set('year', year);
      if (programId) qs.set('programId', programId);
      const res = await fetch(`/api/v1/public/albums?${qs.toString()}`);
      if (!res.ok) throw new Error('Failed to load gallery');
      return (await res.json()) as PublicAlbumsResponse;
    },
  });

  const albums = data?.data.albums ?? [];
  const programs = data?.data.programs ?? [];
  const total = data?.meta.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / 12));

  return (
    <SiteLayout>
      <main className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-[var(--color-ink)]">Photo Gallery</h1>
            <p className="mt-2 text-base text-[var(--color-ink)]/80">
              Stories and moments from our community programs and events.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <select
              aria-label="Filter by year"
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-black/15 bg-white px-3 py-2 text-sm"
            >
              <option value="">All years</option>
              {[2026, 2025, 2024, 2023].map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by program"
              value={programId}
              onChange={(e) => {
                setProgramId(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-black/15 bg-white px-3 py-2 text-sm"
            >
              <option value="">All programs</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {isLoading ? (
          <p className="mt-10 text-sm text-[var(--color-ink)]/70">Loading albums...</p>
        ) : albums.length === 0 ? (
          <p className="mt-10 text-sm text-[var(--color-ink)]/70">No published albums match this filter.</p>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {albums.map((album) => (
              <Link
                key={album.id}
                to={`/gallery/${album.slug}`}
                className="group overflow-hidden rounded-lg border border-black/10 bg-white transition hover:border-[var(--color-leaf)]"
              >
                <div className="aspect-[4/3] bg-[var(--color-mist)]">
                  {album.coverMedia?.variants.medium && (
                    <img
                      src={album.coverMedia.variants.medium}
                      alt={album.coverMedia.altText || album.title}
                      className="h-full w-full object-cover transition group-hover:scale-[1.02]"
                      loading="lazy"
                    />
                  )}
                </div>
                <div className="p-4">
                  <h2 className="text-lg font-semibold text-[var(--color-ink)]">{album.title}</h2>
                  <p className="mt-1 text-xs text-[var(--color-ink)]/70">
                    {album._count.items} photos
                    {album.location ? ` · ${album.location}` : ''}
                    {album.eventDate
                      ? ` · ${new Date(album.eventDate).toLocaleDateString('en-IN', {
                          year: 'numeric',
                          month: 'short',
                        })}`
                      : ''}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-4 text-sm">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded border border-black/15 px-3 py-1.5 disabled:opacity-40"
            >
              Previous
            </button>
            <span>
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-black/15 px-3 py-1.5 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </main>
    </SiteLayout>
  );
}

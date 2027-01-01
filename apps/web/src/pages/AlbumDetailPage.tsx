import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { SiteLayout } from '../components/SiteLayout.js';
import { usePageMeta } from '../lib/usePageMeta.js';

interface AlbumDetailResponse {
  data: {
    id: string;
    title: string;
    description: string;
    location: string | null;
    eventDate: string | null;
    items: Array<{
      id: string;
      caption: string;
      altTextOverride: string | null;
      media: {
        variants: { medium?: string; large?: string };
        altText: string;
        caption: string;
      };
    }>;
  };
}

export function AlbumDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const touchStartX = useRef<number | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-album', slug],
    enabled: Boolean(slug),
    queryFn: async () => {
      const res = await fetch(`/api/v1/public/albums/${encodeURIComponent(slug!)}`);
      if (!res.ok) throw new Error('Album not found');
      return (await res.json()) as AlbumDetailResponse;
    },
  });

  usePageMeta({
    title: data?.data.title ?? 'Photo Album',
    description: data?.data.description,
  });

  const items = data?.data.items ?? [];

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') setLightboxIdx((i) => (i === null ? null : (i + 1) % items.length));
      if (e.key === 'ArrowLeft')
        setLightboxIdx((i) => (i === null ? null : (i - 1 + items.length) % items.length));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, items.length]);

  const activeItem = lightboxIdx !== null ? items[lightboxIdx] : null;

  return (
    <SiteLayout>
      <main className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <Link to="/gallery" className="text-sm font-semibold text-[var(--color-leaf)] hover:underline">
          ← Back to Gallery
        </Link>

        {isLoading ? (
          <p className="mt-8 text-sm">Loading album...</p>
        ) : isError || !data ? (
          <p className="mt-8 text-base">Album not found.</p>
        ) : (
          <>
            <h1 className="mt-4 text-3xl font-bold text-[var(--color-ink)]">{data.data.title}</h1>
            {data.data.description && (
              <p className="mt-2 max-w-[70ch] text-base text-[var(--color-ink)]/80">
                {data.data.description}
              </p>
            )}

            <div className="mt-8 grid gap-4 sm:grid-cols-2 md:grid-cols-3">
              {items.map((item, idx) => {
                const alt = item.altTextOverride || item.media.altText || item.caption || data.data.title;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="group overflow-hidden rounded-lg bg-[var(--color-mist)] text-left focus-visible:outline-2 focus-visible:outline-[var(--color-leaf)]"
                  >
                    <img
                      src={item.media.variants.medium}
                      alt={alt}
                      className="aspect-[4/3] w-full object-cover transition group-hover:scale-[1.02]"
                      loading="lazy"
                    />
                  </button>
                );
              })}
            </div>
          </>
        )}

        {activeItem && lightboxIdx !== null && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Photo viewer"
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4 text-white"
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null) return;
              const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
              const diff = endX - touchStartX.current;
              if (diff > 40) {
                setLightboxIdx((lightboxIdx - 1 + items.length) % items.length);
              } else if (diff < -40) {
                setLightboxIdx((lightboxIdx + 1) % items.length);
              }
              touchStartX.current = null;
            }}
          >
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              aria-label="Close photo viewer"
              className="absolute right-4 top-4 rounded-full bg-white/15 p-2 hover:bg-white/25"
            >
              <X className="h-6 w-6" />
            </button>

            <div className="flex w-full max-w-5xl items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setLightboxIdx((lightboxIdx - 1 + items.length) % items.length)}
                aria-label="Previous photo"
                className="rounded-full bg-white/15 p-2 hover:bg-white/25"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>

              <img
                src={activeItem.media.variants.large || activeItem.media.variants.medium}
                alt={activeItem.altTextOverride || activeItem.media.altText || ''}
                className="max-h-[80vh] max-w-[80vw] rounded object-contain"
              />

              <button
                type="button"
                onClick={() => setLightboxIdx((lightboxIdx + 1) % items.length)}
                aria-label="Next photo"
                className="rounded-full bg-white/15 p-2 hover:bg-white/25"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </div>

            {(activeItem.caption || activeItem.media.caption) && (
              <p className="mt-4 max-w-2xl text-center text-sm text-white/90">
                {activeItem.caption || activeItem.media.caption}
              </p>
            )}
          </div>
        )}
      </main>
    </SiteLayout>
  );
}

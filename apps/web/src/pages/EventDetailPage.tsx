import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { SiteLayout } from '../components/SiteLayout.js';
import { DynamicCmsPage } from '../App.js';
import { usePageMeta } from '../lib/usePageMeta.js';

interface EventDetailResponse {
  data: {
    id: string;
    title: string;
    slug: string;
    summary: string;
    body: string;
    venue: string;
    startAt: string;
  };
}

export function EventDetailPage() {
  const { slug } = useParams<{ slug: string }>();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-event', slug],
    enabled: Boolean(slug),
    retry: false,
    queryFn: async () => {
      const res = await fetch(`/api/v1/public/content/events/${encodeURIComponent(slug!)}`);
      if (!res.ok) throw new Error('Event not found');
      return (await res.json()) as EventDetailResponse;
    },
  });

  const event = data?.data;
  usePageMeta({
    title: event?.title,
    description: event?.summary,
  });

  if (isError) {
    return <DynamicCmsPage />;
  }

  return (
    <SiteLayout>
      <main className="mx-auto w-full max-w-[1000px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <Link to="/news-events" className="text-sm font-semibold hover:underline">
          ← All News & Events
        </Link>

        {isLoading ? (
          <p className="mt-8 text-sm">Loading event...</p>
        ) : !event ? (
          <p className="mt-8 text-base">Event not found.</p>
        ) : (
          <article className="mt-6 space-y-5">
            <h1 className="text-3xl font-extrabold sm:text-4xl">{event.title}</h1>
            <div className="flex flex-wrap gap-4 text-sm opacity-80">
              <span>
                {new Date(event.startAt).toLocaleString('en-IN', {
                  dateStyle: 'long',
                  timeStyle: 'short',
                })}
              </span>
              {event.venue && <span>· {event.venue}</span>}
            </div>
            {event.summary && <p className="text-base opacity-85">{event.summary}</p>}
            {event.body && (
              <div
                className="prose max-w-none"
                dangerouslySetInnerHTML={{ __html: event.body }}
              />
            )}
          </article>
        )}
      </main>
    </SiteLayout>
  );
}

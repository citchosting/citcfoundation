import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { SiteLayout } from '../components/SiteLayout.js';
import { DynamicCmsPage } from '../App.js';
import { usePageMeta } from '../lib/usePageMeta.js';

interface ProgramDetailResponse {
  data: {
    id: string;
    title: string;
    slug: string;
    summary: string;
    body: string;
    coverMedia: { variants: { large?: string; medium?: string }; altText: string } | null;
  };
}

export function ProgramDetailPage() {
  const { slug } = useParams<{ slug: string }>();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-program', slug],
    enabled: Boolean(slug),
    retry: false,
    queryFn: async () => {
      const res = await fetch(`/api/v1/public/content/programs/${encodeURIComponent(slug!)}`);
      if (!res.ok) throw new Error('Program not found');
      return (await res.json()) as ProgramDetailResponse;
    },
  });

  const program = data?.data;
  usePageMeta({
    title: program?.title,
    description: program?.summary,
    ogImageUrl: program?.coverMedia?.variants.large,
  });

  if (isError) {
    return <DynamicCmsPage />;
  }

  return (
    <SiteLayout>
      <main className="mx-auto w-full max-w-[1000px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <Link to="/programs" className="text-sm font-semibold hover:underline">
          ← All Programs
        </Link>

        {isLoading ? (
          <p className="mt-8 text-sm">Loading program...</p>
        ) : !program ? (
          <p className="mt-8 text-base">Program not found.</p>
        ) : (
          <article className="mt-6 space-y-6">
            {program.coverMedia?.variants.large && (
              <img
                src={program.coverMedia.variants.large}
                alt={program.coverMedia.altText || program.title}
                className="aspect-[16/9] w-full rounded-xl object-cover"
              />
            )}
            <h1 className="text-3xl font-extrabold sm:text-4xl">{program.title}</h1>
            {program.summary && <p className="text-base opacity-85">{program.summary}</p>}
            {program.body && (
              <div
                className="prose max-w-none"
                dangerouslySetInnerHTML={{ __html: program.body }}
              />
            )}
            <div className="border-t border-black/10 pt-6">
              <Link
                to="/donate"
                className="inline-block rounded-md bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-white hover:opacity-90"
              >
                Support This Program
              </Link>
            </div>
          </article>
        )}
      </main>
    </SiteLayout>
  );
}

import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { SiteLayout } from '../components/SiteLayout.js';
import { DynamicCmsPage } from '../App.js';
import { usePageMeta } from '../lib/usePageMeta.js';

interface PostDetailResponse {
  data: {
    id: string;
    title: string;
    slug: string;
    excerpt: string;
    body: string;
    publishedAt: string | null;
    category: { name: string; slug: string } | null;
    coverMedia: { variants: { large?: string; medium?: string }; altText: string } | null;
  };
}

export function PostDetailPage() {
  const { slug } = useParams<{ slug: string }>();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-post', slug],
    enabled: Boolean(slug),
    retry: false,
    queryFn: async () => {
      const res = await fetch(`/api/v1/public/content/posts/${encodeURIComponent(slug!)}`);
      if (!res.ok) throw new Error('Post not found');
      return (await res.json()) as PostDetailResponse;
    },
  });

  const post = data?.data;
  usePageMeta({
    title: post?.title,
    description: post?.excerpt,
    ogImageUrl: post?.coverMedia?.variants.large,
  });

  if (isError) {
    return <DynamicCmsPage />;
  }

  return (
    <SiteLayout>
      <main className="mx-auto w-full max-w-[1000px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <Link to="/news-events" className="text-sm font-semibold hover:underline">
          ← All News & Updates
        </Link>

        {isLoading ? (
          <p className="mt-8 text-sm">Loading article...</p>
        ) : !post ? (
          <p className="mt-8 text-base">Article not found.</p>
        ) : (
          <article className="mt-6 space-y-6">
            {post.coverMedia?.variants.large && (
              <img
                src={post.coverMedia.variants.large}
                alt={post.coverMedia.altText || post.title}
                className="aspect-[16/9] w-full rounded-xl object-cover"
              />
            )}
            <div className="flex flex-wrap items-center gap-3 text-xs opacity-75">
              {post.category && (
                <span className="rounded-full bg-[var(--color-primary)]/10 px-3 py-1 font-semibold text-[var(--color-primary)]">
                  {post.category.name}
                </span>
              )}
              {post.publishedAt && (
                <time dateTime={post.publishedAt}>
                  {new Date(post.publishedAt).toLocaleDateString('en-IN', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </time>
              )}
            </div>
            <h1 className="text-3xl font-extrabold sm:text-4xl">{post.title}</h1>
            {post.excerpt && <p className="text-base opacity-85">{post.excerpt}</p>}
            {post.body && (
              <div
                className="prose max-w-none"
                dangerouslySetInnerHTML={{ __html: post.body }}
              />
            )}
          </article>
        )}
      </main>
    </SiteLayout>
  );
}

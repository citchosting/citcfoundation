import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate, Route, Routes } from 'react-router-dom';
import type { Block } from '@citcf/shared';
import { BlockRenderer, type ResolvedBlockContext } from '@citcf/blocks';
import { SiteLayout } from './components/SiteLayout.js';
import { GalleryListPage } from './pages/GalleryListPage.js';
import { AlbumDetailPage } from './pages/AlbumDetailPage.js';
import { CampaignDetailPage } from './pages/CampaignDetailPage.js';
import { ProgramDetailPage } from './pages/ProgramDetailPage.js';
import { PostDetailPage } from './pages/PostDetailPage.js';
import { EventDetailPage } from './pages/EventDetailPage.js';
import { PublicForm } from './components/PublicForm.js';
import { usePageMeta } from './lib/usePageMeta.js';

interface PublicPageResponse {
  data?: {
    redirect?: { toPath: string; statusCode: number };
    page?: {
      id: string;
      title: string;
      slug: string;
      seoTitle: string | null;
      seoDescription: string | null;
      noindex?: boolean;
      blocks: Block[];
    };
    context?: ResolvedBlockContext;
  };
}

export function DynamicCmsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.replace(/^\/+|\/+$/g, '');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-page', slug],
    queryFn: async () => {
      const res = await fetch(`/api/v1/public/pages?slug=${encodeURIComponent(slug)}`);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error('Failed to load page');
      return (await res.json()) as PublicPageResponse;
    },
    retry: false,
  });

  useEffect(() => {
    const redir = data?.data?.redirect;
    if (redir) {
      navigate(redir.toPath, { replace: true });
    }
  }, [data, navigate]);

  const page = data?.data?.page;
  usePageMeta({
    title: page ? page.seoTitle || page.title : isLoading ? undefined : 'Page not found',
    description: page?.seoDescription,
    noindex: page?.noindex,
    isHome: page?.slug === 'home' || slug === '',
  });

  if (isLoading) {
    return (
      <SiteLayout>
        <main className="mx-auto max-w-[1200px] px-6 py-16 text-sm text-[var(--color-ink)]/70">
          Loading...
        </main>
      </SiteLayout>
    );
  }

  if (isError || !data?.data?.page) {
    return (
      <SiteLayout>
        <main className="mx-auto max-w-[1200px] px-6 py-20">
          <h1 className="text-3xl font-bold text-[var(--color-ink)]">Page not found</h1>
          <p className="mt-3 text-base text-[var(--color-ink)]/80">
            The page you are looking for is not available.
          </p>
          <a
            href="/"
            className="mt-6 inline-block rounded-md bg-[var(--color-leaf)] px-4 py-2 text-sm font-semibold text-white"
          >
            Return Home
          </a>
        </main>
      </SiteLayout>
    );
  }

  return (
    <SiteLayout>
      <main>
        <BlockRenderer
          blocks={data.data.page.blocks}
          context={{
            ...data.data.context,
            onNavigate: (url) => navigate(url),
            renderForm: (formKey) => <PublicForm formKey={formKey} />,
          }}
        />
      </main>
    </SiteLayout>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/gallery" element={<GalleryListPage />} />
      <Route path="/gallery/:slug" element={<AlbumDetailPage />} />
      <Route path="/campaigns/:slug" element={<CampaignDetailPage />} />
      <Route path="/programs/:slug" element={<ProgramDetailPage />} />
      <Route path="/news/:slug" element={<PostDetailPage />} />
      <Route path="/posts/:slug" element={<PostDetailPage />} />
      <Route path="/events/:slug" element={<EventDetailPage />} />
      <Route path="*" element={<DynamicCmsPage />} />
    </Routes>
  );
}

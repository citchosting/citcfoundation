import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { SiteLayout } from '../components/SiteLayout.js';
import { usePageMeta } from '../lib/usePageMeta.js';

interface CampaignDetailResponse {
  data: {
    id: string;
    title: string;
    slug: string;
    summary: string;
    body: string;
    suggestedAmounts: number[];
    allowCustomAmount: boolean;
    coverMedia: { variants: { large?: string; medium?: string }; altText: string } | null;
  };
}

export function CampaignDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [selectedAmount, setSelectedAmount] = useState<number>(500);
  const [customAmount, setCustomAmount] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-campaign', slug],
    enabled: Boolean(slug),
    queryFn: async () => {
      const res = await fetch(`/api/v1/public/campaigns/${encodeURIComponent(slug!)}`);
      if (!res.ok) throw new Error('Campaign not found');
      return (await res.json()) as CampaignDetailResponse;
    },
  });

  const campaign = data?.data;
  usePageMeta({
    title: campaign?.title,
    description: campaign?.summary,
    ogImageUrl: campaign?.coverMedia?.variants.large,
  });
  const amounts = Array.isArray(campaign?.suggestedAmounts) && campaign.suggestedAmounts.length > 0
    ? campaign.suggestedAmounts
    : [500, 1000, 2500, 5000];

  const finalAmount = customAmount ? Number(customAmount) || selectedAmount : selectedAmount;

  return (
    <SiteLayout>
      <main className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <Link to="/" className="text-sm font-semibold hover:underline">
          ← Back to Home
        </Link>

        {isLoading ? (
          <p className="mt-8 text-sm">Loading campaign...</p>
        ) : isError || !campaign ? (
          <p className="mt-8 text-base">Campaign not found.</p>
        ) : (
          <div className="mt-6 grid gap-10 md:grid-cols-12">
            <div className="md:col-span-7 space-y-6">
              {campaign.coverMedia?.variants.large && (
                <img
                  src={campaign.coverMedia.variants.large}
                  alt={campaign.coverMedia.altText || campaign.title}
                  className="aspect-[16/10] w-full rounded-xl object-cover"
                />
              )}
              <h1 className="text-3xl font-extrabold sm:text-4xl">{campaign.title}</h1>
              {campaign.summary && <p className="text-base opacity-85">{campaign.summary}</p>}
              {campaign.body && (
                <div
                  className="prose max-w-none"
                  dangerouslySetInnerHTML={{ __html: campaign.body }}
                />
              )}
            </div>

            <aside className="md:col-span-5">
              <div className="rounded-xl border border-black/10 bg-white p-6 shadow-xs space-y-4">
                <h2 className="text-xl font-extrabold">Support This Campaign</h2>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {amounts.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => {
                        setSelectedAmount(amt);
                        setCustomAmount('');
                      }}
                      className={`rounded-md px-3 py-2 text-xs font-bold ${
                        !customAmount && selectedAmount === amt
                          ? 'bg-[var(--color-primary)] text-white'
                          : 'bg-[var(--color-butter)] text-[var(--color-primary)]'
                      }`}
                    >
                      ₹{amt.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>

                {campaign.allowCustomAmount && (
                  <input
                    type="number"
                    min={1}
                    placeholder="Other amount"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    className="w-full rounded-md border border-black/20 px-3 py-2 text-sm"
                  />
                )}

                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/donate?amount=${encodeURIComponent(String(finalAmount))}&campaign=${encodeURIComponent(
                        campaign.slug,
                      )}`,
                    )
                  }
                  className="w-full rounded-md bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-white hover:opacity-90"
                >
                  Donate Now
                </button>
              </div>
            </aside>
          </div>
        )}
      </main>
    </SiteLayout>
  );
}

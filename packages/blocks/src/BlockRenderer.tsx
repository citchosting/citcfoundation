import { useState, type ReactNode } from 'react';
import { Heart, HandHelping, ShieldCheck, Users, Sparkles, MapPin, Mail, Phone } from 'lucide-react';
import type { Block } from '@citcf/shared';

export interface ResolvedMedia {
  id: string;
  altText: string;
  caption: string;
  variants: { thumb?: string; medium?: string; large?: string; pdf?: string };
}

export interface ResolvedBlockContext {
  media?: Record<string, ResolvedMedia>;
  programs?: Array<{ id: string; title: string; slug: string; summary: string; coverUrl?: string }>;
  posts?: Array<{ id: string; title: string; slug: string; excerpt: string; publishedAt?: string | null; coverUrl?: string }>;
  events?: Array<{ id: string; title: string; slug: string; venue: string; startAt: string; summary: string }>;
  team?: Array<{ id: string; name: string; roleTitle: string; group: string; bio: string; photoUrl?: string }>;
  testimonials?: Array<{ id: string; quote: string; authorName: string; authorRole: string; photoUrl?: string }>;
  partners?: Array<{ id: string; name: string; websiteUrl?: string | null; logoUrl?: string }>;
  documents?: Array<{ id: string; title: string; category: string; fiscalYear?: string | null; fileUrl?: string }>;
  campaigns?: Array<{ id: string; title: string; slug: string; summary: string; coverUrl?: string }>;
  donate?: {
    bankName?: string;
    accountName?: string;
    accountNumber?: string;
    ifscCode?: string;
    upiId?: string;
    qrUrl?: string;
    taxNote?: string;
  };
  site?: {
    siteName?: string;
    email?: string;
    phone?: string;
    address?: string;
  };
  galleryImages?: Array<{ url: string; alt: string }>;
  renderForm?: (formKey: string) => ReactNode;
  onNavigate?: (url: string) => void;
}

const BG_CLASSES: Record<Block['settings']['background'], string> = {
  white: 'bg-[var(--color-white)] text-[var(--color-ink)]',
  mist: 'bg-[var(--color-mist)] text-[var(--color-ink)]',
  ink: 'bg-[var(--color-ink)] text-[var(--color-white)]',
  leaf: 'bg-[var(--color-leaf)] text-[var(--color-white)]',
  cream: 'bg-[var(--color-cream)] text-[var(--color-primary)]',
  primary: 'bg-[var(--color-primary)] text-white',
  pink: 'bg-[var(--color-pink)] text-[var(--color-primary)]',
  butter: 'bg-[var(--color-butter)] text-[var(--color-primary)]',
  coral: 'bg-[var(--color-coral)] text-[var(--color-primary)]',
};

const SPACING_CLASSES: Record<Block['settings']['spacing'], string> = {
  compact: 'py-10 sm:py-12',
  normal: 'py-14 sm:py-16',
  spacious: 'py-16 sm:py-24',
};

function ActionLink({
  label,
  url,
  variant = 'primary',
  onNavigate,
}: {
  label: string;
  url: string;
  variant?: 'primary' | 'secondary' | 'marigold';
  onNavigate?: (url: string) => void;
}) {
  const cls =
    variant === 'marigold'
      ? 'bg-[var(--color-marigold)] text-[var(--color-ink)] hover:opacity-90'
      : variant === 'secondary'
        ? 'border border-current text-current hover:opacity-80'
        : 'bg-[var(--color-leaf)] text-white hover:opacity-90';

  return (
    <a
      href={url}
      onClick={(e) => {
        if (onNavigate && url.startsWith('/')) {
          e.preventDefault();
          onNavigate(url);
        }
      }}
      className={`inline-flex items-center justify-center rounded-md px-5 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 ${cls}`}
    >
      {label}
    </a>
  );
}

export function BlockRenderer({
  blocks,
  context = {},
  selectedBlockId,
  onSelectBlock,
}: {
  blocks: Block[];
  context?: ResolvedBlockContext;
  selectedBlockId?: string | null;
  onSelectBlock?: (blockId: string) => void;
}) {
  return (
    <div>
      {blocks
        .filter((b) => !b.hidden)
        .map((block) => {
          const isFullBleed = block.type === 'our_impact';
          return (
            <section
              key={block.id}
              onClick={onSelectBlock ? () => onSelectBlock(block.id) : undefined}
              className={`${
                isFullBleed
                  ? 'bg-[var(--color-primary)] text-white'
                  : `${BG_CLASSES[block.settings.background]} ${SPACING_CLASSES[block.settings.spacing]}`
              } ${
                onSelectBlock ? 'cursor-pointer transition-shadow hover:ring-2 hover:ring-[#1F6F4A]/40' : ''
              } ${selectedBlockId === block.id ? 'ring-2 ring-[#1F6F4A]' : ''}`}
            >
              <div
                className={
                  isFullBleed
                    ? 'w-full'
                    : `mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8 ${
                        block.settings.alignment === 'center' ? 'text-center' : 'text-left'
                      }`
                }
              >
                {renderSingleBlock(block, context)}
              </div>
            </section>
          );
        })}
    </div>
  );
}

function CampaignHeroView({
  block,
  mediaMap,
  onNavigate,
}: {
  block: Extract<Block, { type: 'campaign_hero' }>;
  mediaMap: Record<string, ResolvedMedia>;
  onNavigate?: (url: string) => void;
}) {
  const defaultAmount = block.data.amounts[0]?.amount ?? 500;
  const [selectedAmount, setSelectedAmount] = useState<number>(defaultAmount);
  const [customMode, setCustomMode] = useState(false);
  const [customValue, setCustomValue] = useState('');
  const m = block.data.mediaId ? mediaMap[block.data.mediaId] : undefined;

  const finalAmount = customMode ? Number(customValue) || defaultAmount : selectedAmount;
  const donateUrl = `/donate?amount=${encodeURIComponent(String(finalAmount))}${
    block.data.campaignSlug ? `&campaign=${encodeURIComponent(block.data.campaignSlug)}` : ''
  }`;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[var(--color-primary)] px-6 py-8 text-white sm:px-10 sm:py-10">
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 400"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-15"
        preserveAspectRatio="none"
      >
        <path
          d="M-40,340 C260,120 520,380 860,160 C1020,60 1140,120 1240,40"
          fill="none"
          stroke="currentColor"
          strokeWidth="18"
          strokeLinecap="round"
        />
      </svg>

      <div className="relative z-10 grid items-center gap-8 md:grid-cols-12">
        {/* Left: Headline & Text */}
        <div className="md:col-span-5">
          <h2 className="text-3xl font-extrabold uppercase leading-[1.05] tracking-tight sm:text-5xl">
            {block.data.heading}{' '}
            {block.data.highlightedPart && (
              <span className="text-[var(--color-pink)]">{block.data.highlightedPart}</span>
            )}
          </h2>
          {block.data.text && (
            <p className="mt-4 max-w-[44ch] text-sm leading-relaxed text-white/90 sm:text-base">
              {block.data.text}
            </p>
          )}
        </div>

        {/* Center: Cut-out Person PNG (transparency preserved) */}
        <div className="flex justify-center md:col-span-3">
          {m?.variants.medium || m?.variants.large ? (
            <img
              src={m.variants.medium || m.variants.large}
              alt={m.altText || block.data.heading}
              className="max-h-72 w-auto object-contain"
            />
          ) : (
            <div className="flex h-56 w-44 items-center justify-center rounded-lg border border-white/20 bg-white/5 text-center text-xs text-white/60">
              [Hero photo placeholder]
            </div>
          )}
        </div>

        {/* Right: Cream Donation Card */}
        <div className="rounded-xl bg-[var(--color-cream)] p-5 text-[var(--color-primary)] shadow-lg md:col-span-4">
          <h3 className="text-base font-extrabold leading-snug">{block.data.cardTitle}</h3>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {block.data.amounts.map((item) => {
              const active = !customMode && selectedAmount === item.amount;
              return (
                <button
                  key={`${item.amount}-${item.label}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setCustomMode(false);
                    setSelectedAmount(item.amount);
                  }}
                  className={`rounded-md px-2 py-2 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] ${
                    active
                      ? 'bg-[var(--color-primary)] text-white'
                      : 'bg-[var(--color-butter)] text-[var(--color-primary)] hover:opacity-90'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            {block.data.allowCustomAmount && (
              <button
                type="button"
                aria-pressed={customMode}
                onClick={() => setCustomMode(true)}
                className={`col-span-2 rounded-md px-2 py-2 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] ${
                  customMode
                    ? 'bg-[var(--color-primary)] text-white'
                    : 'bg-[var(--color-butter)] text-[var(--color-primary)] hover:opacity-90'
                }`}
              >
                Other Amount
              </button>
            )}
          </div>

          {customMode && (
            <div className="mt-3">
              <label className="sr-only" htmlFor="custom-hero-amount">
                Custom amount
              </label>
              <input
                id="custom-hero-amount"
                type="number"
                min={1}
                placeholder="Enter amount"
                value={customValue}
                onChange={(e) => setCustomValue(e.target.value)}
                className="w-full rounded-md border border-black/20 bg-white px-3 py-2 text-sm text-[var(--color-primary)]"
              />
            </div>
          )}

          <a
            href={donateUrl}
            onClick={(e) => {
              if (onNavigate) {
                e.preventDefault();
                onNavigate(donateUrl);
              }
            }}
            className="mt-4 block w-full rounded-md bg-[var(--color-primary)] px-4 py-2.5 text-center text-xs font-bold text-white transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
          >
            {block.data.buttonLabel}
          </a>
        </div>
      </div>
    </div>
  );
}

function renderSingleBlock(block: Block, ctx: ResolvedBlockContext): ReactNode {
  const mediaMap = ctx.media ?? {};

  switch (block.type) {
    case 'hero': {
      const m = block.data.mediaId ? mediaMap[block.data.mediaId] : undefined;
      return (
        <div className="grid items-center gap-8 md:grid-cols-2">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">{block.data.heading}</h1>
            {block.data.subheading && (
              <p className="mt-4 max-w-[65ch] text-lg opacity-85">{block.data.subheading}</p>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              {block.data.primaryCta && (
                <ActionLink
                  label={block.data.primaryCta.label}
                  url={block.data.primaryCta.url}
                  variant="marigold"
                  onNavigate={ctx.onNavigate}
                />
              )}
              {block.data.secondaryCta && (
                <ActionLink
                  label={block.data.secondaryCta.label}
                  url={block.data.secondaryCta.url}
                  variant="secondary"
                  onNavigate={ctx.onNavigate}
                />
              )}
            </div>
          </div>
          {m?.variants.large && (
            <img
              src={m.variants.large}
              alt={m.altText || block.data.heading}
              className="aspect-[4/3] w-full rounded-lg object-cover"
            />
          )}
        </div>
      );
    }

    case 'rich_text':
      return (
        <div
          className={`prose max-w-none ${block.data.maxWidth === 'narrow' ? 'max-w-[70ch]' : ''}`}
          dangerouslySetInnerHTML={{ __html: block.data.content }}
        />
      );

    case 'image': {
      const m = block.data.mediaId ? mediaMap[block.data.mediaId] : undefined;
      if (!m?.variants.large) return null;
      const ratioClass =
        block.data.aspectRatio === '16:9'
          ? 'aspect-video'
          : block.data.aspectRatio === '4:3'
            ? 'aspect-[4/3]'
            : '';
      return (
        <figure>
          <img
            src={m.variants.large}
            alt={block.data.altOverride || m.altText || block.data.caption}
            className={`w-full rounded-lg object-cover ${ratioClass}`}
            loading="lazy"
          />
          {(block.data.caption || m.caption) && (
            <figcaption className="mt-2 text-sm opacity-75">
              {block.data.caption || m.caption}
            </figcaption>
          )}
        </figure>
      );
    }

    case 'image_with_text': {
      const m = block.data.mediaId ? mediaMap[block.data.mediaId] : undefined;
      return (
        <div className="grid items-center gap-8 md:grid-cols-2">
          <div className={block.data.imagePosition === 'right' ? 'md:order-2' : ''}>
            {m?.variants.medium ? (
              <img
                src={m.variants.medium}
                alt={m.altText || block.data.heading}
                className="aspect-[4/3] w-full rounded-lg object-cover"
                loading="lazy"
              />
            ) : (
              <div className="aspect-[4/3] w-full rounded-lg bg-black/5" />
            )}
          </div>
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">{block.data.heading}</h2>
            <p className="mt-3 max-w-[65ch] whitespace-pre-line opacity-85">{block.data.body}</p>
            {block.data.cta && (
              <div className="mt-5">
                <ActionLink
                  label={block.data.cta.label}
                  url={block.data.cta.url}
                  onNavigate={ctx.onNavigate}
                />
              </div>
            )}
          </div>
        </div>
      );
    }

    case 'gallery': {
      const cols =
        block.data.columns === '2'
          ? 'sm:grid-cols-2'
          : block.data.columns === '4'
            ? 'sm:grid-cols-2 lg:grid-cols-4'
            : 'sm:grid-cols-2 lg:grid-cols-3';
      return (
        <div>
          {block.data.heading && <h2 className="mb-6 text-2xl font-bold">{block.data.heading}</h2>}
          <div className={`grid gap-4 ${cols}`}>
            {block.data.mediaIds.map((mid) => {
              const m = mediaMap[mid];
              if (!m?.variants.medium) return null;
              return (
                <img
                  key={mid}
                  src={m.variants.medium}
                  alt={m.altText || m.caption}
                  className="aspect-[4/3] w-full rounded-md object-cover"
                  loading="lazy"
                />
              );
            })}
          </div>
        </div>
      );
    }

    case 'video_embed': {
      const src =
        block.data.provider === 'youtube'
          ? `https://www.youtube.com/embed/${block.data.videoId}`
          : `https://player.vimeo.com/video/${block.data.videoId}`;
      return (
        <div>
          <h2 className="mb-4 text-2xl font-bold">{block.data.title}</h2>
          <div className="aspect-video w-full overflow-hidden rounded-lg bg-black">
            <iframe
              src={src}
              title={block.data.title}
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
          {block.data.caption && <p className="mt-2 text-sm opacity-75">{block.data.caption}</p>}
        </div>
      );
    }

    case 'impact_numbers':
      return (
        <div>
          {block.data.heading && <h2 className="mb-8 text-2xl font-bold">{block.data.heading}</h2>}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {block.data.items.map((item, i) => (
              <div key={i} className="border-l-4 border-[var(--color-marigold)] pl-4">
                <p className="text-3xl font-bold">{item.value}</p>
                <p className="mt-1 text-sm font-medium">{item.label}</p>
                {item.note && <p className="mt-1 text-xs opacity-75">{item.note}</p>}
              </div>
            ))}
          </div>
        </div>
      );

    case 'cards_grid': {
      const cols = block.data.columns === '2' ? 'md:grid-cols-2' : 'md:grid-cols-3';
      return (
        <div>
          {block.data.heading && <h2 className="mb-6 text-2xl font-bold">{block.data.heading}</h2>}
          <div className={`grid gap-6 ${cols}`}>
            {block.data.cards.map((card, i) => {
              const m = card.mediaId ? mediaMap[card.mediaId] : undefined;
              return (
                <div key={i} className="border-t-2 border-[var(--color-leaf)] pt-4">
                  {m?.variants.medium && (
                    <img
                      src={m.variants.medium}
                      alt={m.altText || card.title}
                      className="mb-4 aspect-[16/10] w-full rounded object-cover"
                      loading="lazy"
                    />
                  )}
                  <h3 className="text-lg font-semibold">{card.title}</h3>
                  {card.body && <p className="mt-2 text-sm opacity-80">{card.body}</p>}
                  {card.cta && (
                    <div className="mt-3">
                      <a
                        href={card.cta.url}
                        className="text-sm font-semibold text-[var(--color-leaf)] hover:underline"
                      >
                        {card.cta.label} →
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    case 'programs_list':
      return (
        <div>
          <h2 className="mb-6 text-2xl font-bold">{block.data.heading}</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {(ctx.programs ?? []).slice(0, block.data.limit).map((p) => (
              <a
                key={p.id}
                href={`/programs/${p.slug}`}
                className="block rounded-lg border border-black/10 p-5 transition hover:border-[var(--color-leaf)]"
              >
                <h3 className="text-lg font-semibold">{p.title}</h3>
                {block.data.showSummary && p.summary && (
                  <p className="mt-2 text-sm opacity-80">{p.summary}</p>
                )}
              </a>
            ))}
          </div>
        </div>
      );

    case 'latest_news': {
      const posts = (ctx.posts ?? []).slice(0, block.data.limit);
      if (posts.length === 0) return null;
      return (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-[#F9A894] to-[var(--color-coral)] px-6 py-12 text-[var(--color-primary)] sm:px-10">
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 400"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
            preserveAspectRatio="none"
          >
            <path
              d="M-40,320 C320,260 660,180 1240,60"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="16"
              strokeLinecap="round"
            />
          </svg>

          <div className="relative z-10">
            <h2 className="mb-8 text-center text-3xl font-extrabold sm:text-4xl">
              {block.data.heading}
            </h2>
            <div className="grid gap-5 md:grid-cols-3">
              {posts.map((p) => (
                <article
                  key={p.id}
                  className="flex flex-col justify-between rounded-lg border border-white/70 bg-white/25 p-3 text-left backdrop-blur-[2px]"
                >
                  <div>
                    <div className="aspect-[16/10] overflow-hidden rounded bg-white/40">
                      {p.coverUrl && (
                        <img
                          src={p.coverUrl}
                          alt={p.title}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      )}
                    </div>
                    <h3 className="mt-3 text-sm font-extrabold leading-snug">{p.title}</h3>
                    {p.excerpt && <p className="mt-1.5 text-xs opacity-85">{p.excerpt}</p>}
                  </div>
                  <div className="mt-4">
                    <a
                      href={`/news/${p.slug}`}
                      onClick={(e) => {
                        if (ctx.onNavigate) {
                          e.preventDefault();
                          ctx.onNavigate(`/news/${p.slug}`);
                        }
                      }}
                      className="inline-block rounded bg-white px-3 py-1.5 text-[11px] font-bold text-[var(--color-primary)] hover:opacity-90"
                    >
                      Learn More
                    </a>
                  </div>
                </article>
              ))}
            </div>
            <div className="mt-8 text-center">
              <ActionLink
                label="See all news"
                url="/news-events"
                onNavigate={ctx.onNavigate}
              />
            </div>
          </div>
        </div>
      );
    }

    case 'upcoming_events':
      return (
        <div>
          <h2 className="mb-6 text-2xl font-bold">{block.data.heading}</h2>
          <div className="space-y-4">
            {(ctx.events ?? []).slice(0, block.data.limit).map((e) => (
              <div key={e.id} className="flex flex-col gap-1 border-l-4 border-[var(--color-leaf)] pl-4">
                <h3 className="text-lg font-semibold">{e.title}</h3>
                <p className="text-xs opacity-75">
                  {new Date(e.startAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
                  {e.venue ? ` · ${e.venue}` : ''}
                </p>
                {e.summary && <p className="text-sm opacity-80">{e.summary}</p>}
              </div>
            ))}
          </div>
        </div>
      );

    case 'team':
      return (
        <div>
          <h2 className="mb-6 text-2xl font-bold">{block.data.heading}</h2>
          <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3">
            {(ctx.team ?? [])
              .filter((m) => block.data.group === 'ALL' || m.group === block.data.group)
              .map((m) => (
                <div key={m.id}>
                  {m.photoUrl && (
                    <img
                      src={m.photoUrl}
                      alt={m.name}
                      className="mb-3 aspect-square w-full rounded-lg object-cover"
                      loading="lazy"
                    />
                  )}
                  <h3 className="font-semibold">{m.name}</h3>
                  <p className="text-sm opacity-75">{m.roleTitle}</p>
                  {m.bio && <p className="mt-2 text-sm opacity-80">{m.bio}</p>}
                </div>
              ))}
          </div>
        </div>
      );

    case 'testimonials':
      return (
        <div>
          <h2 className="mb-6 text-2xl font-bold">{block.data.heading}</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {(ctx.testimonials ?? []).slice(0, block.data.limit).map((t) => (
              <blockquote key={t.id} className="border-l-4 border-[var(--color-marigold)] pl-4">
                <p className="text-sm italic">“{t.quote}”</p>
                <footer className="mt-3 text-xs font-semibold">
                  {t.authorName}
                  {t.authorRole ? ` — ${t.authorRole}` : ''}
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      );

    case 'partner_logos': {
      const partners = (ctx.partners ?? []).slice(0, block.data.limit);
      if (partners.length === 0) return null;
      return (
        <div>
          <h2 className="mb-8 text-center text-3xl font-extrabold sm:text-4xl">
            {block.data.heading}
          </h2>
          <div className="grid grid-cols-2 border-l border-t border-black/10 md:grid-cols-4">
            {partners.map((p) => (
              <div
                key={p.id}
                className="flex min-h-[110px] items-center justify-center border-b border-r border-black/10 bg-white/50 p-6 text-center text-sm font-semibold"
              >
                {p.logoUrl ? (
                  <img
                    src={p.logoUrl}
                    alt={p.name}
                    className="max-h-12 w-auto object-contain"
                    loading="lazy"
                  />
                ) : (
                  <span>{p.name}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'timeline':
      return (
        <div>
          <h2 className="mb-6 text-2xl font-bold">{block.data.heading}</h2>
          <ol className="space-y-6 border-l-2 border-[var(--color-leaf)] pl-6">
            {block.data.milestones.map((m, i) => (
              <li key={i}>
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-leaf)]">
                  {m.year}
                </span>
                <h3 className="text-lg font-semibold">{m.title}</h3>
                {m.description && <p className="mt-1 text-sm opacity-80">{m.description}</p>}
              </li>
            ))}
          </ol>
        </div>
      );

    case 'faq':
      return (
        <div className="max-w-[75ch]">
          <h2 className="mb-6 text-2xl font-bold">{block.data.heading}</h2>
          <div className="divide-y divide-black/10">
            {block.data.items.map((item, i) => (
              <details key={i} className="py-4">
                <summary className="cursor-pointer font-semibold">{item.question}</summary>
                <p className="mt-2 text-sm opacity-85">{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      );

    case 'call_to_action':
      return (
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-bold">{block.data.heading}</h2>
            {block.data.body && <p className="mt-2 max-w-[60ch] opacity-85">{block.data.body}</p>}
          </div>
          <div className="flex flex-wrap gap-3">
            <ActionLink
              label={block.data.primaryCta.label}
              url={block.data.primaryCta.url}
              variant="marigold"
              onNavigate={ctx.onNavigate}
            />
            {block.data.secondaryCta && (
              <ActionLink
                label={block.data.secondaryCta.label}
                url={block.data.secondaryCta.url}
                variant="secondary"
                onNavigate={ctx.onNavigate}
              />
            )}
          </div>
        </div>
      );

    case 'donate_details': {
      const d = ctx.donate ?? {};
      const searchParams =
        typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const rawAmount = Number(searchParams?.get('amount') ?? '');
      const validAmount =
        Number.isFinite(rawAmount) && rawAmount >= 1 && rawAmount <= 10000000
          ? Math.round(rawAmount)
          : null;
      const campaignParam = searchParams?.get('campaign')?.trim() || '';
      const upiUrl =
        d.upiId && !d.upiId.startsWith('[Placeholder')
          ? `upi://pay?pa=${encodeURIComponent(d.upiId)}&pn=${encodeURIComponent(
              d.accountName ?? 'CITC Foundation',
            )}${validAmount ? `&am=${validAmount}` : ''}&cu=INR${
              campaignParam ? `&tn=${encodeURIComponent(campaignParam)}` : ''
            }`
          : null;

      return (
        <div className="grid gap-8 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-extrabold sm:text-3xl">{block.data.heading}</h2>
            {block.data.intro && <p className="mt-3 opacity-85">{block.data.intro}</p>}
            {(validAmount || campaignParam) && (
              <div className="mt-4 rounded-lg border border-black/10 bg-white p-4 text-sm">
                <p className="font-bold">Selected Contribution</p>
                {campaignParam && <p className="mt-1">Campaign: {campaignParam}</p>}
                {validAmount && <p className="mt-1">Amount: ₹{validAmount.toLocaleString('en-IN')}</p>}
                <p className="mt-2 text-xs opacity-75">
                  Please complete the transfer using the bank or UPI details shown. Transfers are
                  verified manually by our team.
                </p>
              </div>
            )}
            {d.taxNote && <p className="mt-3 text-xs opacity-75">{d.taxNote}</p>}
            {block.data.note && <p className="mt-2 text-xs opacity-75">{block.data.note}</p>}
          </div>
          <div className="space-y-4 rounded-lg border border-black/10 bg-white p-6 text-[var(--color-primary)]">
            {block.data.showBank && (
              <div className="space-y-1 text-sm">
                <p className="font-semibold">Bank Transfer</p>
                <p>Account Name: {d.accountName ?? '[Placeholder]'}</p>
                <p>Bank: {d.bankName ?? '[Placeholder]'}</p>
                <p>Account Number: {d.accountNumber ?? '[Placeholder]'}</p>
                <p>IFSC: {d.ifscCode ?? '[Placeholder]'}</p>
              </div>
            )}
            {block.data.showUpi && (
              <div className="text-sm">
                <p className="font-semibold">UPI ID</p>
                <p>{d.upiId ?? '[Placeholder]'}</p>
                {upiUrl && (
                  <a
                    href={upiUrl}
                    className="mt-2 inline-block rounded-md bg-[var(--color-primary)] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Open UPI App{validAmount ? ` (₹${validAmount})` : ''}
                  </a>
                )}
              </div>
            )}
            {block.data.showQr && d.qrUrl && (
              <img src={d.qrUrl} alt="Donation UPI QR code" className="h-40 w-40 object-contain" />
            )}
          </div>
        </div>
      );
    }

    case 'downloads':
      return (
        <div>
          <h2 className="mb-6 text-2xl font-bold">{block.data.heading}</h2>
          <ul className="divide-y divide-black/10">
            {(ctx.documents ?? [])
              .filter((d) => block.data.category === 'ALL' || d.category === block.data.category)
              .map((d) => (
                <li key={d.id} className="flex items-center justify-between py-3 text-sm">
                  <span>
                    {d.title}
                    {d.fiscalYear ? ` (${d.fiscalYear})` : ''}
                  </span>
                  {d.fileUrl && (
                    <a
                      href={d.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[var(--color-leaf)] hover:underline"
                    >
                      Download PDF
                    </a>
                  )}
                </li>
              ))}
          </ul>
        </div>
      );

    case 'form': {
      const isContact = block.data.formKey === 'contact';
      const photos = ctx.galleryImages ?? [];
      const collageSlots = [
        'col-span-2 row-span-2',
        'col-span-2 row-span-2',
        'col-span-2 row-span-2',
        'col-span-3 row-span-2',
        'col-span-3 row-span-2',
        'col-span-2 row-span-2',
        'col-span-2 row-span-2',
        'col-span-2 row-span-2',
      ];
      return (
        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* Left column: Office Address for Contact, compact non-scrollable Collage Grid for other forms */}
          <div className="lg:col-span-6">
            {isContact ? (
              <div className="rounded-xl border border-[var(--color-primary)]/15 bg-slate-50/70 p-6 sm:p-8 space-y-5">
                <div>
                  <h2 className="text-2xl font-extrabold">{block.data.heading || 'Contact Us'}</h2>
                  {block.data.intro && <p className="mt-2 text-sm opacity-80">{block.data.intro}</p>}
                </div>
                <div className="space-y-4 border-t border-[var(--color-primary)]/10 pt-5 text-sm">
                  <div className="flex items-start gap-3">
                    <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]" />
                    <div>
                      <p className="font-bold">Office Address</p>
                      <p className="mt-0.5 opacity-80">
                        {ctx.site?.address || '[Placeholder: Registered office address]'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Mail className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]" />
                    <div>
                      <p className="font-bold">Email</p>
                      <p className="mt-0.5 opacity-80">
                        {ctx.site?.email || 'contact@citcfoundation.com'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Phone className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]" />
                    <div>
                      <p className="font-bold">Phone</p>
                      <p className="mt-0.5 opacity-80">
                        {ctx.site?.phone || '[Placeholder: +91-00000-00000]'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {block.data.heading && <h2 className="text-2xl font-extrabold">{block.data.heading}</h2>}
                {block.data.intro && <p className="text-sm opacity-80">{block.data.intro}</p>}
                <div
                  className="grid h-[420px] grid-cols-6 grid-rows-6 gap-2 overflow-hidden rounded-xl border border-[var(--color-primary)]/15 bg-slate-50/70 p-2.5"
                  aria-label="Community photo collage"
                >
                  {collageSlots.map((spanCls, idx) => {
                    const customEntry = block.data.collagePhotos?.[idx];
                    const customMedia = customEntry?.mediaId ? mediaMap[customEntry.mediaId] : undefined;
                    const customUrl = customMedia?.variants.medium || customMedia?.variants.large || customMedia?.variants.thumb;
                    const photo = customUrl
                      ? { url: customUrl, alt: customEntry?.caption || customMedia?.altText || 'Community photo' }
                      : photos[idx];
                    return (
                      <div
                        key={idx}
                        className={`${spanCls} overflow-hidden rounded-lg border border-[var(--color-primary)]/10 bg-slate-200/70`}
                      >
                        {photo ? (
                          <img
                            src={photo.url}
                            alt={photo.alt}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-[var(--color-primary)]/5 text-[10px] font-medium text-[var(--color-primary)]/40">
                            CITC
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right column: Compact non-scrollable Form */}
          <div className="rounded-xl border border-[var(--color-primary)]/15 bg-white p-5 shadow-xs sm:p-6 lg:col-span-6">
            {ctx.renderForm ? (
              ctx.renderForm(block.data.formKey)
            ) : (
              <p className="text-sm opacity-70">[Embedded form: {block.data.formKey}]</p>
            )}
          </div>
        </div>
      );
    }

    case 'map':
      return (
        <div>
          <h2 className="mb-3 text-2xl font-bold">{block.data.heading}</h2>
          <p className="mb-4 text-sm opacity-85">{block.data.address}</p>
          {block.data.embedUrl && (
            <iframe
              src={block.data.embedUrl}
              title={block.data.heading}
              className="h-72 w-full rounded-lg border-0"
              loading="lazy"
            />
          )}
        </div>
      );

    case 'spacer':
      return (
        <div
          className={
            block.data.size === 'sm' ? 'h-4' : block.data.size === 'lg' ? 'h-16' : 'h-8'
          }
          aria-hidden="true"
        />
      );

    case 'headline_banner':
      return (
        <h1 className="text-center text-4xl font-extrabold uppercase tracking-tight sm:text-6xl lg:text-7xl">
          {block.data.headline}
        </h1>
      );

    case 'campaign_hero':
      return (
        <CampaignHeroView
          block={block}
          mediaMap={mediaMap}
          onNavigate={ctx.onNavigate}
        />
      );

    case 'current_campaigns': {
      const list = (ctx.campaigns ?? []).slice(0, block.data.limit);
      if (list.length === 0) return null;
      return (
        <div>
          <h2 className="mb-8 text-2xl font-extrabold sm:text-3xl">{block.data.heading}</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {list.map((c) => (
              <div
                key={c.id}
                className="flex flex-col overflow-hidden rounded-lg border border-black/10 bg-white p-3 text-center text-[var(--color-primary)] shadow-xs"
              >
                <div className="aspect-[16/10] overflow-hidden rounded bg-[var(--color-cream)]">
                  {c.coverUrl && (
                    <img
                      src={c.coverUrl}
                      alt={c.title}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  )}
                </div>
                <h3 className="mt-4 flex-1 text-base font-extrabold">{c.title}</h3>
                <div className="mt-4">
                  <ActionLink
                    label="Donate Now"
                    url={`/donate?campaign=${encodeURIComponent(c.slug)}`}
                    onNavigate={ctx.onNavigate}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'giving_mosaic': {
      const iconMap = {
        heart: Heart,
        hand: HandHelping,
        shield: ShieldCheck,
        users: Users,
        sparkles: Sparkles,
      };
      return (
        <div>
          <h2 className="mb-8 text-center text-3xl font-extrabold sm:text-4xl">
            {block.data.heading}
          </h2>
          <div className="grid gap-5 md:grid-cols-3">
            {block.data.items.map((item, idx) => {
              if (item.kind === 'photo') {
                const m = item.mediaId ? mediaMap[item.mediaId] : undefined;
                return (
                  <div
                    key={idx}
                    className="overflow-hidden rounded-lg border border-[var(--color-primary)]/15 bg-white/50"
                  >
                    {m?.variants.medium && (
                      <img
                        src={m.variants.medium}
                        alt={m.altText || item.title || 'Community impact'}
                        className="h-full min-h-[220px] w-full object-cover"
                        loading="lazy"
                      />
                    )}
                  </div>
                );
              }
              const Icon = iconMap[item.icon] ?? Heart;
              return (
                <div
                  key={idx}
                  className="flex flex-col justify-between rounded-lg border border-[var(--color-primary)]/20 bg-white p-6 text-left text-[var(--color-primary)] shadow-xs"
                >
                  <div>
                    <Icon className="h-7 w-7 stroke-[1.75]" aria-hidden="true" />
                    <h3 className="mt-4 text-lg font-extrabold leading-snug">{item.title}</h3>
                    {item.text && (
                      <p className="mt-2 text-xs leading-relaxed opacity-80">{item.text}</p>
                    )}
                  </div>
                  {item.buttonLabel && (
                    <div className="mt-5">
                      <ActionLink
                        label={item.buttonLabel}
                        url={item.buttonUrl || '/donate'}
                        onNavigate={ctx.onNavigate}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    case 'our_impact': {
      const tintMap = {
        pink: 'bg-[#F6D7DF]',
        mint: 'bg-[#C8F6DF]',
        lavender: 'bg-[#E6DFFF]',
        rose: 'bg-[#FFC7D7]',
      };
      const iconMap = {
        heart: Heart,
        hand: HandHelping,
        users: Users,
        sparkles: Sparkles,
      };
      return (
        <div className="relative overflow-hidden bg-[var(--color-primary)] py-14 text-white sm:py-16">
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 400"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-15"
            preserveAspectRatio="none"
          >
            <path
              d="M-40,360 C340,260 660,120 1240,40"
              fill="none"
              stroke="currentColor"
              strokeWidth="16"
              strokeLinecap="round"
            />
          </svg>
          <div className="relative z-10 mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <h2 className="mb-8 text-center text-3xl font-extrabold sm:text-4xl">
              {block.data.heading}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {block.data.stats.map((st, idx) => {
                const Icon = iconMap[st.icon] ?? Heart;
                return (
                  <div
                    key={idx}
                    className={`rounded-md p-5 text-center text-[var(--color-primary)] ${
                      tintMap[st.tint] ?? tintMap.pink
                    }`}
                  >
                    <Icon className="mx-auto h-7 w-7 stroke-[1.75]" aria-hidden="true" />
                    <p className="mt-3 text-xl font-extrabold">{st.figure}</p>
                    {st.description && <p className="mt-1.5 text-xs opacity-85">{st.description}</p>}
                  </div>
                );
              })}
            </div>
            {block.data.reportLabel && (
              <div className="mt-8 text-center">
                <a
                  href={block.data.reportUrl || '/donate'}
                  onClick={(e) => {
                    if (ctx.onNavigate && (block.data.reportUrl || '').startsWith('/')) {
                      e.preventDefault();
                      ctx.onNavigate(block.data.reportUrl || '/donate');
                    }
                  }}
                  className="inline-block rounded-md bg-[var(--color-orange)] px-5 py-2.5 text-xs font-bold text-[var(--color-primary)] hover:opacity-90"
                >
                  {block.data.reportLabel}
                </a>
              </div>
            )}
          </div>
        </div>
      );
    }

    case 'action_tiles':
      return <ActionTilesView block={block} mediaMap={mediaMap} onNavigate={ctx.onNavigate} />;
  }
}

function ActionTilesView({
  block,
  mediaMap,
  onNavigate,
}: {
  block: Extract<Block, { type: 'action_tiles' }>;
  mediaMap: Record<string, ResolvedMedia>;
  onNavigate?: (url: string) => void;
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  return (
    <div>
      <h2 className="mx-auto mb-8 max-w-[18ch] text-center text-3xl font-extrabold leading-tight sm:text-4xl">
        {block.data.heading}
      </h2>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {block.data.tiles.map((tile, idx) => {
          const m = tile.mediaId ? mediaMap[tile.mediaId] : undefined;
          const isOpen = openIdx === idx;
          return (
            <div
              key={idx}
              className="rounded-lg border border-black/10 bg-white p-3 text-left text-[var(--color-primary)] shadow-xs"
            >
              <div className="aspect-[16/10] overflow-hidden rounded bg-[var(--color-cream)]">
                {m?.variants.medium && (
                  <img
                    src={m.variants.medium}
                    alt={m.altText || tile.title}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                )}
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold">{tile.title}</h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${tile.title}`}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-black/15 text-sm font-bold hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-[var(--color-primary)]"
                >
                  {isOpen ? '−' : '+'}
                </button>
              </div>
              {isOpen && (
                <div className="mt-3 space-y-3 border-t border-black/10 pt-3">
                  {tile.description && <p className="text-xs opacity-85">{tile.description}</p>}
                  <ActionLink
                    label={tile.buttonLabel || 'Learn More'}
                    url={tile.buttonUrl || '/donate'}
                    onNavigate={onNavigate}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

import type { ReactNode } from 'react';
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
  donate?: {
    bankName?: string;
    accountName?: string;
    accountNumber?: string;
    ifscCode?: string;
    upiId?: string;
    qrUrl?: string;
    taxNote?: string;
  };
  renderForm?: (formKey: string) => ReactNode;
  onNavigate?: (url: string) => void;
}

const BG_CLASSES: Record<Block['settings']['background'], string> = {
  white: 'bg-[var(--color-white)] text-[var(--color-ink)]',
  mist: 'bg-[var(--color-mist)] text-[var(--color-ink)]',
  ink: 'bg-[var(--color-ink)] text-[var(--color-white)]',
  leaf: 'bg-[var(--color-leaf)] text-[var(--color-white)]',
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
        .map((block) => (
          <section
            key={block.id}
            onClick={onSelectBlock ? () => onSelectBlock(block.id) : undefined}
            className={`${BG_CLASSES[block.settings.background]} ${SPACING_CLASSES[block.settings.spacing]} ${
              onSelectBlock ? 'cursor-pointer transition-shadow hover:ring-2 hover:ring-[#1F6F4A]/40' : ''
            } ${selectedBlockId === block.id ? 'ring-2 ring-[#1F6F4A]' : ''}`}
          >
            <div
              className={`mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8 ${
                block.settings.alignment === 'center' ? 'text-center' : 'text-left'
              }`}
            >
              {renderSingleBlock(block, context)}
            </div>
          </section>
        ))}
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

    case 'latest_news':
      return (
        <div>
          <h2 className="mb-6 text-2xl font-bold">{block.data.heading}</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {(ctx.posts ?? []).slice(0, block.data.limit).map((p) => (
              <a
                key={p.id}
                href={`/news/${p.slug}`}
                className="block border-b border-black/10 pb-4 hover:opacity-80"
              >
                <h3 className="text-lg font-semibold">{p.title}</h3>
                {p.excerpt && <p className="mt-2 text-sm opacity-80">{p.excerpt}</p>}
              </a>
            ))}
          </div>
        </div>
      );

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

    case 'partner_logos':
      return (
        <div>
          <h2 className="mb-6 text-2xl font-bold">{block.data.heading}</h2>
          <div className="flex flex-wrap items-center gap-8">
            {(ctx.partners ?? []).slice(0, block.data.limit).map((p) => (
              <div key={p.id} className="text-sm font-medium opacity-80">
                {p.logoUrl ? (
                  <img src={p.logoUrl} alt={p.name} className="h-12 w-auto object-contain" loading="lazy" />
                ) : (
                  <span>{p.name}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      );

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
      return (
        <div className="grid gap-8 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold">{block.data.heading}</h2>
            {block.data.intro && <p className="mt-3 opacity-85">{block.data.intro}</p>}
            {d.taxNote && <p className="mt-3 text-xs opacity-75">{d.taxNote}</p>}
            {block.data.note && <p className="mt-2 text-xs opacity-75">{block.data.note}</p>}
          </div>
          <div className="space-y-4 rounded-lg border border-black/10 p-6">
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

    case 'form':
      return (
        <div className="max-w-[640px]">
          {block.data.heading && <h2 className="mb-2 text-2xl font-bold">{block.data.heading}</h2>}
          {block.data.intro && <p className="mb-6 text-sm opacity-80">{block.data.intro}</p>}
          {ctx.renderForm ? (
            ctx.renderForm(block.data.formKey)
          ) : (
            <p className="text-sm opacity-70">[Embedded form: {block.data.formKey}]</p>
          )}
        </div>
      );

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
  }
}

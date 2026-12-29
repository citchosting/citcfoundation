import type { Block } from '@citcf/shared';
import { getPrisma } from '../db.js';

export async function resolveBlockContext(blocks: Block[]) {
  const prisma = getPrisma();

  // Collect all referenced media IDs from blocks
  const mediaIds = new Set<string>();
  let needsPrograms = false;
  let needsCampaigns = false;
  let needsPosts = false;
  let needsEvents = false;
  let needsTeam = false;
  let needsTestimonials = false;
  let needsPartners = false;
  let needsDocuments = false;
  let needsDonate = false;
  let needsSite = false;
  let needsGalleryImages = false;

  for (const b of blocks) {
    if (b.hidden) continue;
    if (b.type === 'hero' && b.data.mediaId) mediaIds.add(b.data.mediaId);
    if (b.type === 'campaign_hero' && b.data.mediaId) mediaIds.add(b.data.mediaId);
    if (b.type === 'image' && b.data.mediaId) mediaIds.add(b.data.mediaId);
    if (b.type === 'image_with_text' && b.data.mediaId) mediaIds.add(b.data.mediaId);
    if (b.type === 'gallery') {
      for (const id of b.data.mediaIds) mediaIds.add(id);
    }
    if (b.type === 'cards_grid') {
      for (const c of b.data.cards) {
        if (c.mediaId) mediaIds.add(c.mediaId);
      }
    }
    if (b.type === 'giving_mosaic') {
      for (const item of b.data.items) {
        if (item.mediaId) mediaIds.add(item.mediaId);
      }
    }
    if (b.type === 'action_tiles') {
      for (const tile of b.data.tiles) {
        if (tile.mediaId) mediaIds.add(tile.mediaId);
      }
    }
    if (b.type === 'programs_list') needsPrograms = true;
    if (b.type === 'current_campaigns') needsCampaigns = true;
    if (b.type === 'latest_news') needsPosts = true;
    if (b.type === 'upcoming_events') needsEvents = true;
    if (b.type === 'team') needsTeam = true;
    if (b.type === 'testimonials') needsTestimonials = true;
    if (b.type === 'partner_logos') needsPartners = true;
    if (b.type === 'downloads') needsDocuments = true;
    if (b.type === 'donate_details') needsDonate = true;
    if (b.type === 'form') {
      needsSite = true;
      for (const cp of b.data.collagePhotos ?? []) {
        if (cp.mediaId) mediaIds.add(cp.mediaId);
      }
      if (b.data.formKey !== 'contact') needsGalleryImages = true;
    }
  }

  // Also resolve album items for gallery blocks referencing an albumId
  const albumIds = blocks
    .filter((b): b is Extract<Block, { type: 'gallery' }> => !b.hidden && b.type === 'gallery' && Boolean(b.data.albumId))
    .map((b) => b.data.albumId!);

  if (albumIds.length > 0) {
    const albumItems = await prisma.albumItem.findMany({
      where: { albumId: { in: albumIds } },
      orderBy: { sortOrder: 'asc' },
    });
    for (const item of albumItems) {
      mediaIds.add(item.mediaId);
    }
  }

  const mediaRows =
    mediaIds.size > 0
      ? await prisma.media.findMany({
          where: { id: { in: Array.from(mediaIds) }, deletedAt: null },
        })
      : [];

  const media: Record<string, { id: string; altText: string; caption: string; variants: Record<string, string> }> = {};
  for (const m of mediaRows) {
    media[m.id] = {
      id: m.id,
      altText: m.altText,
      caption: m.caption,
      variants: (m.variants ?? {}) as Record<string, string>,
    };
  }

  const [programs, campaigns, posts, events, team, testimonials, partners, documents, donateSetting, siteSetting, galleryItems] =
    await Promise.all([
      needsPrograms
        ? prisma.program.findMany({
            where: { status: 'PUBLISHED', deletedAt: null },
            orderBy: { sortOrder: 'asc' },
            take: 24,
            include: { coverMedia: true },
          })
        : Promise.resolve([]),
      needsCampaigns
        ? prisma.campaign.findMany({
            where: { status: 'PUBLISHED', deletedAt: null },
            orderBy: [{ sortOrder: 'asc' }, { publishedAt: 'desc' }],
            take: 12,
            include: { coverMedia: true },
          })
        : Promise.resolve([]),
      needsPosts
        ? prisma.post.findMany({
            where: { status: 'PUBLISHED', deletedAt: null },
            orderBy: { publishedAt: 'desc' },
            take: 12,
            include: { coverMedia: true },
          })
        : Promise.resolve([]),
      needsEvents
        ? prisma.event.findMany({
            where: { status: 'PUBLISHED', deletedAt: null },
            orderBy: { startAt: 'asc' },
            take: 12,
          })
        : Promise.resolve([]),
      needsTeam
        ? prisma.teamMember.findMany({
            where: { status: 'PUBLISHED', deletedAt: null },
            orderBy: { sortOrder: 'asc' },
            include: { photoMedia: true },
          })
        : Promise.resolve([]),
      needsTestimonials
        ? prisma.testimonial.findMany({
            where: { status: 'PUBLISHED', consentOnFile: true, deletedAt: null },
            orderBy: { sortOrder: 'asc' },
            take: 12,
            include: { photoMedia: true },
          })
        : Promise.resolve([]),
      needsPartners
        ? prisma.partner.findMany({
            where: { status: 'PUBLISHED', deletedAt: null },
            orderBy: { sortOrder: 'asc' },
            take: 24,
            include: { logoMedia: true },
          })
        : Promise.resolve([]),
      needsDocuments
        ? prisma.document.findMany({
            where: { status: 'PUBLISHED', deletedAt: null },
            orderBy: { sortOrder: 'asc' },
            include: { media: true },
          })
        : Promise.resolve([]),
      needsDonate ? prisma.setting.findUnique({ where: { key: 'donate' } }) : Promise.resolve(null),
      needsSite ? prisma.setting.findUnique({ where: { key: 'site' } }) : Promise.resolve(null),
      needsGalleryImages
        ? prisma.albumItem.findMany({
            where: { album: { status: 'PUBLISHED', deletedAt: null } },
            orderBy: { sortOrder: 'asc' },
            take: 9,
          })
        : Promise.resolve([]),
    ]);

  const galleryMediaIds = galleryItems.map((gi) => gi.mediaId);
  const galleryMediaRows =
    galleryMediaIds.length > 0
      ? await prisma.media.findMany({
          where: { id: { in: galleryMediaIds }, consentOnFile: true, deletedAt: null },
        })
      : [];
  const galleryMediaById = new Map(galleryMediaRows.map((m) => [m.id, m]));

  const siteVal = (siteSetting?.value ?? {}) as Record<string, unknown>;

  const donateVal = (donateSetting?.value ?? {}) as Record<string, unknown>;
  let qrUrl: string | undefined;
  if (typeof donateVal.qrMediaId === 'string' && donateVal.qrMediaId) {
    const qrMedia = await prisma.media.findUnique({ where: { id: donateVal.qrMediaId } });
    qrUrl = ((qrMedia?.variants ?? {}) as Record<string, string>).medium;
  }

  return {
    media,
    programs: programs.map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      summary: p.summary,
      coverUrl: ((p.coverMedia?.variants ?? {}) as Record<string, string>).medium,
    })),
    campaigns: campaigns.map((c) => ({
      id: c.id,
      title: c.title,
      slug: c.slug,
      summary: c.summary,
      coverUrl: ((c.coverMedia?.variants ?? {}) as Record<string, string>).medium,
    })),
    posts: posts.map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      excerpt: p.excerpt,
      publishedAt: p.publishedAt?.toISOString() ?? null,
      coverUrl: ((p.coverMedia?.variants ?? {}) as Record<string, string>).medium,
    })),
    events: events.map((e) => ({
      id: e.id,
      title: e.title,
      slug: e.slug,
      venue: e.venue,
      startAt: e.startAt.toISOString(),
      summary: e.summary,
    })),
    team: team.map((t) => ({
      id: t.id,
      name: t.name,
      roleTitle: t.roleTitle,
      group: t.group,
      bio: t.bio,
      photoUrl: ((t.photoMedia?.variants ?? {}) as Record<string, string>).medium,
    })),
    testimonials: testimonials.map((t) => ({
      id: t.id,
      quote: t.quote,
      authorName: t.authorName,
      authorRole: t.authorRole,
      photoUrl: ((t.photoMedia?.variants ?? {}) as Record<string, string>).thumb,
    })),
    partners: partners.map((p) => ({
      id: p.id,
      name: p.name,
      websiteUrl: p.websiteUrl,
      logoUrl: ((p.logoMedia?.variants ?? {}) as Record<string, string>).thumb,
    })),
    documents: documents.map((d) => ({
      id: d.id,
      title: d.title,
      category: d.category,
      fiscalYear: d.fiscalYear,
      fileUrl: ((d.media?.variants ?? {}) as Record<string, string>).pdf,
    })),
    donate: needsDonate
      ? {
          bankName: donateVal.bankName as string | undefined,
          accountName: donateVal.accountName as string | undefined,
          accountNumber: donateVal.accountNumber as string | undefined,
          ifscCode: donateVal.ifscCode as string | undefined,
          upiId: donateVal.upiId as string | undefined,
          qrUrl,
          taxNote: donateVal.taxNote as string | undefined,
        }
      : undefined,
    site: needsSite
      ? {
          siteName: siteVal.siteName as string | undefined,
          email: siteVal.email as string | undefined,
          phone: siteVal.phone as string | undefined,
          address: siteVal.address as string | undefined,
        }
      : undefined,
    galleryImages: needsGalleryImages
      ? galleryItems
          .map((gi) => {
            const m = galleryMediaById.get(gi.mediaId);
            return {
              url: ((m?.variants ?? {}) as Record<string, string>).medium ?? '',
              alt: gi.altTextOverride || m?.altText || gi.caption || 'Community gallery photo',
            };
          })
          .filter((g) => Boolean(g.url))
      : undefined,
  };
}

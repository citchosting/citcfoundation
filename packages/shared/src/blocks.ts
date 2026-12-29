import { z } from 'zod';
import { SafeUrlSchema } from './urls.js';

export const BlockSettingsSchema = z.object({
  background: z
    .enum(['white', 'mist', 'ink', 'leaf', 'cream', 'primary', 'pink', 'butter', 'coral'])
    .default('cream'),
  spacing: z.enum(['compact', 'normal', 'spacious']).default('normal'),
  alignment: z.enum(['left', 'center']).default('left'),
});

export type BlockSettings = z.infer<typeof BlockSettingsSchema>;

const CtaSchema = z.object({
  label: z.string().min(1).max(60),
  url: SafeUrlSchema,
});

const BaseBlock = {
  id: z.string().min(1),
  version: z.literal(1).default(1),
  hidden: z.boolean().default(false),
  settings: BlockSettingsSchema.default({
    background: 'white',
    spacing: 'normal',
    alignment: 'left',
  }),
};

export const HeroBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('hero'),
  data: z.object({
    heading: z.string().min(1).max(160),
    subheading: z.string().max(400).default(''),
    mediaId: z.string().nullable().default(null),
    primaryCta: CtaSchema.optional(),
    secondaryCta: CtaSchema.optional(),
  }),
});

export const RichTextBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('rich_text'),
  data: z.object({
    content: z.string().default(''),
    maxWidth: z.enum(['narrow', 'normal']).default('narrow'),
  }),
});

export const ImageBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('image'),
  data: z.object({
    mediaId: z.string().nullable().default(null),
    caption: z.string().max(300).default(''),
    altOverride: z.string().max(300).default(''),
    aspectRatio: z.enum(['auto', '16:9', '4:3']).default('auto'),
  }),
});

export const ImageWithTextBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('image_with_text'),
  data: z.object({
    heading: z.string().min(1).max(160),
    body: z.string().default(''),
    mediaId: z.string().nullable().default(null),
    imagePosition: z.enum(['left', 'right']).default('left'),
    cta: CtaSchema.optional(),
  }),
});

export const GalleryBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('gallery'),
  data: z.object({
    heading: z.string().max(160).default(''),
    albumId: z.string().nullable().default(null),
    mediaIds: z.array(z.string()).default([]),
    columns: z.enum(['2', '3', '4']).default('3'),
  }),
});

export const VideoEmbedBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('video_embed'),
  data: z.object({
    provider: z.enum(['youtube', 'vimeo']),
    videoId: z.string().regex(/^[a-zA-Z0-9_-]{4,32}$/, 'Invalid YouTube or Vimeo video ID'),
    title: z.string().min(1).max(160),
    caption: z.string().max(300).default(''),
  }),
});

export const ImpactNumbersBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('impact_numbers'),
  data: z.object({
    heading: z.string().max(160).default(''),
    items: z
      .array(
        z.object({
          value: z.string().min(1).max(40),
          label: z.string().min(1).max(100),
          note: z.string().max(160).default(''),
        }),
      )
      .max(6)
      .default([]),
  }),
});

export const CardsGridBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('cards_grid'),
  data: z.object({
    heading: z.string().max(160).default(''),
    columns: z.enum(['2', '3']).default('3'),
    cards: z
      .array(
        z.object({
          title: z.string().min(1).max(120),
          body: z.string().max(400).default(''),
          mediaId: z.string().nullable().default(null),
          cta: CtaSchema.optional(),
        }),
      )
      .max(12)
      .default([]),
  }),
});

export const ProgramsListBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('programs_list'),
  data: z.object({
    heading: z.string().max(160).default('Our Programs'),
    limit: z.number().int().min(1).max(24).default(6),
    showSummary: z.boolean().default(true),
  }),
});

export const LatestNewsBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('latest_news'),
  data: z.object({
    heading: z.string().max(160).default('Latest News & Stories'),
    categoryId: z.string().nullable().default(null),
    limit: z.number().int().min(1).max(12).default(3),
  }),
});

export const UpcomingEventsBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('upcoming_events'),
  data: z.object({
    heading: z.string().max(160).default('Upcoming Events'),
    limit: z.number().int().min(1).max(12).default(3),
    includePast: z.boolean().default(false),
  }),
});

export const TeamBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('team'),
  data: z.object({
    heading: z.string().max(160).default('Team & Trustees'),
    group: z.enum(['ALL', 'TEAM', 'TRUSTEE']).default('ALL'),
  }),
});

export const TestimonialsBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('testimonials'),
  data: z.object({
    heading: z.string().max(160).default('Voices from the Community'),
    limit: z.number().int().min(1).max(12).default(3),
  }),
});

export const PartnerLogosBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('partner_logos'),
  data: z.object({
    heading: z.string().max(160).default('Partners & Supporters'),
    limit: z.number().int().min(1).max(24).default(12),
  }),
});

export const TimelineBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('timeline'),
  data: z.object({
    heading: z.string().max(160).default('Our Journey'),
    milestones: z
      .array(
        z.object({
          year: z.string().min(1).max(20),
          title: z.string().min(1).max(120),
          description: z.string().max(400).default(''),
        }),
      )
      .default([]),
  }),
});

export const FaqBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('faq'),
  data: z.object({
    heading: z.string().max(160).default('Frequently Asked Questions'),
    items: z
      .array(
        z.object({
          question: z.string().min(1).max(200),
          answer: z.string().min(1).max(1000),
        }),
      )
      .default([]),
  }),
});

export const CallToActionBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('call_to_action'),
  data: z.object({
    heading: z.string().min(1).max(160),
    body: z.string().max(400).default(''),
    primaryCta: CtaSchema,
    secondaryCta: CtaSchema.optional(),
  }),
});

export const DonateDetailsBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('donate_details'),
  data: z.object({
    heading: z.string().max(160).default('Support Our Work'),
    intro: z.string().max(500).default(''),
    showBank: z.boolean().default(true),
    showUpi: z.boolean().default(true),
    showQr: z.boolean().default(true),
    note: z.string().max(300).default(''),
  }),
});

export const DownloadsBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('downloads'),
  data: z.object({
    heading: z.string().max(160).default('Reports & Documents'),
    category: z.enum(['ALL', 'ANNUAL_REPORT', 'CERTIFICATE', 'POLICY', 'OTHER']).default('ALL'),
  }),
});

export const FormBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('form'),
  data: z.object({
    formKey: z.string().min(1).max(60),
    heading: z.string().max(160).default(''),
    intro: z.string().max(400).default(''),
    collagePhotos: z
      .array(
        z.object({
          mediaId: z.string().nullable().default(null),
          caption: z.string().max(120).default(''),
        }),
      )
      .max(8)
      .default([]),
  }),
});

export const MapBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('map'),
  data: z.object({
    heading: z.string().max(160).default('Find Us'),
    address: z.string().min(1).max(300),
    embedUrl: z
      .string()
      .url()
      .refine(
        (u) =>
          u.startsWith('https://www.openstreetmap.org/') ||
          u.startsWith('https://maps.google.com/') ||
          u.startsWith('https://www.google.com/maps/'),
        'Only OpenStreetMap or Google Maps embed URLs are allowed',
      )
      .optional(),
  }),
});

export const SpacerBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('spacer'),
  data: z.object({
    size: z.enum(['sm', 'md', 'lg']).default('md'),
  }),
});

export const HeadlineBannerBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('headline_banner'),
  data: z.object({
    headline: z.string().min(1).max(120),
  }),
});

export const CampaignHeroBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('campaign_hero'),
  data: z.object({
    heading: z.string().min(1).max(160),
    highlightedPart: z.string().max(120).default(''),
    text: z.string().max(400).default(''),
    mediaId: z.string().nullable().default(null),
    campaignSlug: z.string().max(120).default(''),
    cardTitle: z.string().min(1).max(120).default('Support This Campaign'),
    amounts: z
      .array(
        z.object({
          amount: z.number().int().positive().max(10000000),
          label: z.string().min(1).max(20),
        }),
      )
      .max(8)
      .default([
        { amount: 500, label: '₹500' },
        { amount: 1000, label: '₹1,000' },
        { amount: 2500, label: '₹2,500' },
        { amount: 5000, label: '₹5,000' },
      ]),
    allowCustomAmount: z.boolean().default(true),
    buttonLabel: z.string().min(1).max(40).default('Donate Now'),
  }),
});

export const CurrentCampaignsBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('current_campaigns'),
  data: z.object({
    heading: z.string().min(1).max(120).default('Current campaigns'),
    limit: z.number().int().min(1).max(12).default(3),
    pickedCampaignIds: z.array(z.string()).default([]),
  }),
});

export const GivingMosaicBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('giving_mosaic'),
  data: z.object({
    heading: z.string().min(1).max(140).default('Giving With Purpose'),
    items: z
      .array(
        z.object({
          kind: z.enum(['card', 'photo']).default('card'),
          icon: z.enum(['heart', 'hand', 'shield', 'users', 'sparkles']).default('heart'),
          title: z.string().max(100).default(''),
          text: z.string().max(300).default(''),
          buttonLabel: z.string().max(40).default(''),
          buttonUrl: z.string().max(200).default('/donate'),
          mediaId: z.string().nullable().default(null),
        }),
      )
      .max(12)
      .default([]),
  }),
});

export const OurImpactBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('our_impact'),
  data: z.object({
    heading: z.string().min(1).max(120).default('Our Impact'),
    stats: z
      .array(
        z.object({
          icon: z.enum(['heart', 'hand', 'users', 'sparkles']).default('heart'),
          figure: z.string().min(1).max(60),
          description: z.string().max(200).default(''),
          tint: z.enum(['pink', 'mint', 'lavender', 'rose']).default('pink'),
        }),
      )
      .max(8)
      .default([]),
    reportLabel: z.string().max(60).default('See our latest Annual Report'),
    reportUrl: z.string().max(300).default('/donate'),
  }),
});

export const ActionTilesBlockSchema = z.object({
  ...BaseBlock,
  type: z.literal('action_tiles'),
  data: z.object({
    heading: z.string().min(1).max(140).default('What would you like to do today?'),
    tiles: z
      .array(
        z.object({
          title: z.string().min(1).max(100),
          description: z.string().max(300).default(''),
          buttonLabel: z.string().max(40).default('Learn More'),
          buttonUrl: z.string().max(200).default('/donate'),
          mediaId: z.string().nullable().default(null),
        }),
      )
      .max(9)
      .default([]),
  }),
});

export const BlockSchema = z.discriminatedUnion('type', [
  HeroBlockSchema,
  RichTextBlockSchema,
  ImageBlockSchema,
  ImageWithTextBlockSchema,
  GalleryBlockSchema,
  VideoEmbedBlockSchema,
  ImpactNumbersBlockSchema,
  CardsGridBlockSchema,
  ProgramsListBlockSchema,
  LatestNewsBlockSchema,
  UpcomingEventsBlockSchema,
  TeamBlockSchema,
  TestimonialsBlockSchema,
  PartnerLogosBlockSchema,
  TimelineBlockSchema,
  FaqBlockSchema,
  CallToActionBlockSchema,
  DonateDetailsBlockSchema,
  DownloadsBlockSchema,
  FormBlockSchema,
  MapBlockSchema,
  SpacerBlockSchema,
  HeadlineBannerBlockSchema,
  CampaignHeroBlockSchema,
  CurrentCampaignsBlockSchema,
  GivingMosaicBlockSchema,
  OurImpactBlockSchema,
  ActionTilesBlockSchema,
]);

export type Block = z.infer<typeof BlockSchema>;
export type BlockType = Block['type'];

export const PageBlocksSchema = z.array(BlockSchema);

export interface BlockCatalogEntry {
  type: BlockType;
  label: string;
  description: string;
  defaultData: Record<string, unknown>;
}

export const BLOCK_CATALOG: BlockCatalogEntry[] = [
  { type: 'hero', label: 'Hero', description: 'Large photo hero with headline and CTAs', defaultData: { heading: 'New Hero Heading', subheading: '[Placeholder: Supporting sentence]', mediaId: null } },
  { type: 'rich_text', label: 'Rich Text', description: 'Formatted prose block', defaultData: { content: '<p>[Placeholder: Write your content here]</p>', maxWidth: 'narrow' } },
  { type: 'image', label: 'Image', description: 'Single photograph with caption', defaultData: { mediaId: null, caption: '', altOverride: '', aspectRatio: 'auto' } },
  { type: 'image_with_text', label: 'Image with Text', description: 'Side-by-side photo and story', defaultData: { heading: 'Section Heading', body: '[Placeholder: Story text]', mediaId: null, imagePosition: 'left' } },
  { type: 'gallery', label: 'Gallery Strip', description: 'Photo grid from an album or media', defaultData: { heading: 'From the Field', albumId: null, mediaIds: [], columns: '3' } },
  { type: 'video_embed', label: 'Video Embed', description: 'YouTube or Vimeo video', defaultData: { provider: 'youtube', videoId: 'dQw4w9WgXcQ', title: 'Program Video', caption: '' } },
  { type: 'impact_numbers', label: 'Impact Numbers', description: 'Key figures with notes', defaultData: { heading: 'Our Reach', items: [{ value: '[Placeholder]', label: 'Metric label', note: '' }] } },
  { type: 'cards_grid', label: 'Cards Grid', description: '2 or 3 column feature cards', defaultData: { heading: 'Focus Areas', columns: '3', cards: [{ title: 'Card Title', body: '[Placeholder description]', mediaId: null }] } },
  { type: 'programs_list', label: 'Programs List', description: 'Published NGO programs', defaultData: { heading: 'Our Programs', limit: 6, showSummary: true } },
  { type: 'latest_news', label: 'Latest News', description: 'Recent published news & stories', defaultData: { heading: 'Latest News & Stories', categoryId: null, limit: 3 } },
  { type: 'upcoming_events', label: 'Upcoming Events', description: 'Published upcoming events', defaultData: { heading: 'Upcoming Events', limit: 3, includePast: false } },
  { type: 'team', label: 'Team & Trustees', description: 'Published team members and trustees', defaultData: { heading: 'Our Team', group: 'ALL' } },
  { type: 'testimonials', label: 'Testimonials', description: 'Consented community voices', defaultData: { heading: 'Community Voices', limit: 3 } },
  { type: 'partner_logos', label: 'Partner Logos', description: 'Published partners & supporters', defaultData: { heading: 'Partners & Supporters', limit: 12 } },
  { type: 'timeline', label: 'Timeline', description: 'Chronological milestones', defaultData: { heading: 'Our Journey', milestones: [{ year: '2026', title: 'Milestone', description: '[Placeholder]' }] } },
  { type: 'faq', label: 'FAQ', description: 'Expandable questions and answers', defaultData: { heading: 'Frequently Asked Questions', items: [{ question: 'Sample question?', answer: '[Placeholder answer]' }] } },
  { type: 'call_to_action', label: 'Call to Action', description: 'Highlighted action banner', defaultData: { heading: 'Get Involved', body: '[Placeholder invitation]', primaryCta: { label: 'Volunteer', url: '/get-involved' } } },
  { type: 'donate_details', label: 'Donate Details', description: 'Bank, UPI, and QR details from settings', defaultData: { heading: 'Support CITC Foundation', intro: '[Placeholder]', showBank: true, showUpi: true, showQr: true, note: '' } },
  { type: 'downloads', label: 'Downloads', description: 'Annual reports and certificates', defaultData: { heading: 'Documents & Reports', category: 'ALL' } },
  { type: 'form', label: 'Form', description: 'Embed a CMS form (contact, volunteer)', defaultData: { formKey: 'contact', heading: 'Send a Message', intro: '' } },
  { type: 'map', label: 'Map & Address', description: 'Office address and optional map embed', defaultData: { heading: 'Visit Us', address: '[Placeholder: Office address]' } },
  { type: 'spacer', label: 'Spacer', description: 'Vertical breathing room', defaultData: { size: 'md' } },
  { type: 'headline_banner', label: 'Headline Banner', description: 'Huge centered uppercase banner line', defaultData: { headline: '[Placeholder: WHERE COMPASSION MEETS ACTION]' } },
  {
    type: 'campaign_hero',
    label: 'Campaign Hero',
    description: 'Dark maroon rounded panel with cut-out photo and donation card',
    defaultData: {
      heading: '[PLACEHOLDER: EVERY CONTRIBUTION COUNTS]',
      highlightedPart: '[PLACEHOLDER: SUPPORT TODAY]',
      text: '[Placeholder: Short description of the featured appeal.]',
      mediaId: null,
      campaignSlug: '',
      cardTitle: '[Placeholder: Featured Appeal]',
      amounts: [
        { amount: 500, label: '₹500' },
        { amount: 1000, label: '₹1,000' },
        { amount: 2500, label: '₹2,500' },
        { amount: 5000, label: '₹5,000' },
      ],
      allowCustomAmount: true,
      buttonLabel: 'Donate Now',
    },
  },
  { type: 'current_campaigns', label: 'Current Campaigns', description: '3-column campaign cards with Donate button', defaultData: { heading: 'Current campaigns', limit: 3, pickedCampaignIds: [] } },
  { type: 'giving_mosaic', label: 'Giving Mosaic', description: '3-column alternating icon cards and photos', defaultData: { heading: '[Placeholder: Giving With Purpose]', items: [] } },
  { type: 'our_impact', label: 'Our Impact', description: 'Dark section with 4 tinted stat cards and report button', defaultData: { heading: 'Our Impact', stats: [{ icon: 'users', figure: '[Placeholder]', description: 'Verified figure to be added', tint: 'pink' }], reportLabel: 'See our latest Annual Report', reportUrl: '/donate' } },
  { type: 'action_tiles', label: 'Action Tiles', description: '6 photo tiles with expandable + details', defaultData: { heading: 'What would you like to do today?', tiles: [] } },
];

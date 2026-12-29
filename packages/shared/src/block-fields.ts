import type { BlockType } from './blocks.js';

export type FieldDef =
  | { name: string; label: string; kind: 'text'; maxLength?: number; placeholder?: string; required?: boolean }
  | { name: string; label: string; kind: 'textarea'; maxLength?: number; placeholder?: string; required?: boolean }
  | { name: string; label: string; kind: 'rich_text' }
  | { name: string; label: string; kind: 'image'; accept?: 'image' | 'pdf'; help?: string }
  | { name: string; label: string; kind: 'link' }
  | { name: string; label: string; kind: 'button'; optional?: boolean }
  | {
      name: string;
      label: string;
      kind: 'choice';
      options: Array<{ value: string; label: string; swatch?: string }>;
    }
  | { name: string; label: string; kind: 'toggle' }
  | { name: string; label: string; kind: 'number'; min?: number; max?: number }
  | {
      name: string;
      label: string;
      kind: 'content_picker';
      resource: 'programs' | 'posts' | 'albums' | 'categories' | 'campaigns';
      multiple?: boolean;
    }
  | {
      name: string;
      label: string;
      kind: 'repeater';
      itemLabelField: string;
      maxItems?: number;
      fields: FieldDef[];
    };

export interface BlockEditorMeta {
  type: BlockType;
  label: string;
  icon: string;
  description: string;
  fields: FieldDef[];
}

export const BLOCK_FIELD_SCHEMAS: Record<BlockType, BlockEditorMeta> = {
  hero: {
    type: 'hero',
    label: 'Hero',
    icon: 'LayoutTemplate',
    description: 'Large photo hero with headline and action buttons',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160, required: true },
      { name: 'subheading', label: 'Subheading', kind: 'textarea', maxLength: 400 },
      { name: 'mediaId', label: 'Hero Photo', kind: 'image' },
      { name: 'primaryCta', label: 'Primary Button', kind: 'button', optional: true },
      { name: 'secondaryCta', label: 'Secondary Button', kind: 'button', optional: true },
    ],
  },
  rich_text: {
    type: 'rich_text',
    label: 'Rich Text',
    icon: 'AlignLeft',
    description: 'Formatted prose block with headings, lists, and links',
    fields: [
      { name: 'content', label: 'Content', kind: 'rich_text' },
      {
        name: 'maxWidth',
        label: 'Text Width',
        kind: 'choice',
        options: [
          { value: 'narrow', label: 'Readable (70ch)' },
          { value: 'normal', label: 'Full Container' },
        ],
      },
    ],
  },
  image: {
    type: 'image',
    label: 'Image',
    icon: 'Image',
    description: 'Single photograph with optional caption and aspect ratio',
    fields: [
      { name: 'mediaId', label: 'Photo', kind: 'image' },
      { name: 'caption', label: 'Caption', kind: 'text', maxLength: 300 },
      { name: 'altOverride', label: 'Alt Text Override', kind: 'text', maxLength: 300 },
      {
        name: 'aspectRatio',
        label: 'Aspect Ratio',
        kind: 'choice',
        options: [
          { value: 'auto', label: 'Natural' },
          { value: '16:9', label: '16:9 Widescreen' },
          { value: '4:3', label: '4:3 Classic' },
        ],
      },
    ],
  },
  image_with_text: {
    type: 'image_with_text',
    label: 'Image with Text',
    icon: 'Columns2',
    description: 'Side-by-side photograph and story',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160, required: true },
      { name: 'body', label: 'Story Text', kind: 'textarea', maxLength: 2000 },
      { name: 'mediaId', label: 'Photo', kind: 'image' },
      {
        name: 'imagePosition',
        label: 'Photo Side',
        kind: 'choice',
        options: [
          { value: 'left', label: 'Left' },
          { value: 'right', label: 'Right' },
        ],
      },
      { name: 'cta', label: 'Action Button', kind: 'button', optional: true },
    ],
  },
  gallery: {
    type: 'gallery',
    label: 'Gallery Strip',
    icon: 'Images',
    description: 'Photo grid from an album or selected images',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160 },
      { name: 'albumId', label: 'From Album (optional)', kind: 'content_picker', resource: 'albums' },
      {
        name: 'columns',
        label: 'Columns',
        kind: 'choice',
        options: [
          { value: '2', label: '2 Columns' },
          { value: '3', label: '3 Columns' },
          { value: '4', label: '4 Columns' },
        ],
      },
    ],
  },
  video_embed: {
    type: 'video_embed',
    label: 'Video Embed',
    icon: 'Video',
    description: 'YouTube or Vimeo video player',
    fields: [
      {
        name: 'provider',
        label: 'Provider',
        kind: 'choice',
        options: [
          { value: 'youtube', label: 'YouTube' },
          { value: 'vimeo', label: 'Vimeo' },
        ],
      },
      { name: 'videoId', label: 'Video ID (e.g. dQw4w9WgXcQ)', kind: 'text', maxLength: 32, required: true },
      { name: 'title', label: 'Accessible Title', kind: 'text', maxLength: 160, required: true },
      { name: 'caption', label: 'Caption', kind: 'text', maxLength: 300 },
    ],
  },
  impact_numbers: {
    type: 'impact_numbers',
    label: 'Impact Numbers',
    icon: 'BarChart3',
    description: 'Key verified figures with labels and notes',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160 },
      {
        name: 'items',
        label: 'Figures',
        kind: 'repeater',
        itemLabelField: 'label',
        maxItems: 6,
        fields: [
          { name: 'value', label: 'Figure', kind: 'text', maxLength: 40, required: true },
          { name: 'label', label: 'Label', kind: 'text', maxLength: 100, required: true },
          { name: 'note', label: 'Source / Note', kind: 'text', maxLength: 160 },
        ],
      },
    ],
  },
  cards_grid: {
    type: 'cards_grid',
    label: 'Cards Grid',
    icon: 'LayoutGrid',
    description: '2 or 3 column feature cards',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160 },
      {
        name: 'columns',
        label: 'Columns',
        kind: 'choice',
        options: [
          { value: '2', label: '2 Columns' },
          { value: '3', label: '3 Columns' },
        ],
      },
      {
        name: 'cards',
        label: 'Cards',
        kind: 'repeater',
        itemLabelField: 'title',
        maxItems: 12,
        fields: [
          { name: 'title', label: 'Title', kind: 'text', maxLength: 120, required: true },
          { name: 'body', label: 'Description', kind: 'textarea', maxLength: 400 },
          { name: 'mediaId', label: 'Image (optional)', kind: 'image' },
          { name: 'cta', label: 'Link Button (optional)', kind: 'button', optional: true },
        ],
      },
    ],
  },
  programs_list: {
    type: 'programs_list',
    label: 'Programs List',
    icon: 'Briefcase',
    description: 'Published NGO programs from the Content module',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160 },
      { name: 'limit', label: 'Max Programs to Show', kind: 'number', min: 1, max: 24 },
      { name: 'showSummary', label: 'Show Program Summary', kind: 'toggle' },
    ],
  },
  latest_news: {
    type: 'latest_news',
    label: 'Latest News',
    icon: 'Newspaper',
    description: 'Recent published news & stories',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160 },
      { name: 'categoryId', label: 'Filter Category (optional)', kind: 'content_picker', resource: 'categories' },
      { name: 'limit', label: 'Number of Posts', kind: 'number', min: 1, max: 12 },
    ],
  },
  upcoming_events: {
    type: 'upcoming_events',
    label: 'Upcoming Events',
    icon: 'Calendar',
    description: 'Published upcoming or past events',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160 },
      { name: 'limit', label: 'Number of Events', kind: 'number', min: 1, max: 12 },
      { name: 'includePast', label: 'Include Past Events', kind: 'toggle' },
    ],
  },
  team: {
    type: 'team',
    label: 'Team & Trustees',
    icon: 'Users',
    description: 'Published team members and trustees',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160 },
      {
        name: 'group',
        label: 'Group',
        kind: 'choice',
        options: [
          { value: 'ALL', label: 'All Members & Trustees' },
          { value: 'TEAM', label: 'Team Only' },
          { value: 'TRUSTEE', label: 'Trustees Only' },
        ],
      },
    ],
  },
  testimonials: {
    type: 'testimonials',
    label: 'Testimonials',
    icon: 'Quote',
    description: 'Consented community voices',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160 },
      { name: 'limit', label: 'Max Testimonials', kind: 'number', min: 1, max: 12 },
    ],
  },
  partner_logos: {
    type: 'partner_logos',
    label: 'Partner Logos',
    icon: 'Handshake',
    description: 'Published partners & supporters',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160 },
      { name: 'limit', label: 'Max Partners', kind: 'number', min: 1, max: 24 },
    ],
  },
  timeline: {
    type: 'timeline',
    label: 'Timeline',
    icon: 'GitCommitHorizontal',
    description: 'Chronological milestones',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160 },
      {
        name: 'milestones',
        label: 'Milestones',
        kind: 'repeater',
        itemLabelField: 'title',
        fields: [
          { name: 'year', label: 'Year', kind: 'text', maxLength: 20, required: true },
          { name: 'title', label: 'Title', kind: 'text', maxLength: 120, required: true },
          { name: 'description', label: 'Description', kind: 'textarea', maxLength: 400 },
        ],
      },
    ],
  },
  faq: {
    type: 'faq',
    label: 'FAQ',
    icon: 'HelpCircle',
    description: 'Expandable questions and answers',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160 },
      {
        name: 'items',
        label: 'Questions',
        kind: 'repeater',
        itemLabelField: 'question',
        fields: [
          { name: 'question', label: 'Question', kind: 'text', maxLength: 200, required: true },
          { name: 'answer', label: 'Answer', kind: 'textarea', maxLength: 1000, required: true },
        ],
      },
    ],
  },
  call_to_action: {
    type: 'call_to_action',
    label: 'Call to Action',
    icon: 'Megaphone',
    description: 'Highlighted action banner with buttons',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160, required: true },
      { name: 'body', label: 'Supporting Text', kind: 'textarea', maxLength: 400 },
      { name: 'primaryCta', label: 'Primary Button', kind: 'button' },
      { name: 'secondaryCta', label: 'Secondary Button', kind: 'button', optional: true },
    ],
  },
  donate_details: {
    type: 'donate_details',
    label: 'Donate Details',
    icon: 'HeartHandshake',
    description: 'Bank, UPI, and QR details from Site Settings',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160 },
      { name: 'intro', label: 'Introduction', kind: 'textarea', maxLength: 500 },
      { name: 'showBank', label: 'Show Bank Transfer Details', kind: 'toggle' },
      { name: 'showUpi', label: 'Show UPI ID', kind: 'toggle' },
      { name: 'showQr', label: 'Show UPI QR Code', kind: 'toggle' },
      { name: 'note', label: 'Additional Note', kind: 'text', maxLength: 300 },
    ],
  },
  downloads: {
    type: 'downloads',
    label: 'Downloads',
    icon: 'FileDown',
    description: 'Annual reports and certificates from Documents',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160 },
      {
        name: 'category',
        label: 'Document Category',
        kind: 'choice',
        options: [
          { value: 'ALL', label: 'All Documents' },
          { value: 'ANNUAL_REPORT', label: 'Annual Reports' },
          { value: 'CERTIFICATE', label: 'Certificates' },
          { value: 'POLICY', label: 'Policies' },
          { value: 'OTHER', label: 'Other' },
        ],
      },
    ],
  },
  form: {
    type: 'form',
    label: 'Form',
    icon: 'Inbox',
    description: 'Embed a CMS form (Contact, Volunteer, etc.)',
    fields: [
      { name: 'formKey', label: 'Form Key (e.g. contact, volunteer)', kind: 'text', maxLength: 60, required: true },
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160 },
      { name: 'intro', label: 'Introduction', kind: 'textarea', maxLength: 400 },
      {
        name: 'collagePhotos',
        label: 'Photo Collage Grid (up to 8 photos for non-contact forms)',
        kind: 'repeater',
        itemLabelField: 'caption',
        maxItems: 8,
        fields: [
          { name: 'mediaId', label: 'Photo', kind: 'image', accept: 'image' },
          { name: 'caption', label: 'Label / Alt Text', kind: 'text', maxLength: 120 },
        ],
      },
    ],
  },
  map: {
    type: 'map',
    label: 'Map & Address',
    icon: 'MapPin',
    description: 'Office address and optional OpenStreetMap/Google Maps embed',
    fields: [
      { name: 'heading', label: 'Heading', kind: 'text', maxLength: 160 },
      { name: 'address', label: 'Address', kind: 'textarea', maxLength: 300, required: true },
      { name: 'embedUrl', label: 'Map Embed URL (optional)', kind: 'text' },
    ],
  },
  spacer: {
    type: 'spacer',
    label: 'Spacer',
    icon: 'MoveVertical',
    description: 'Vertical breathing room between sections',
    fields: [
      {
        name: 'size',
        label: 'Height',
        kind: 'choice',
        options: [
          { value: 'sm', label: 'Small' },
          { value: 'md', label: 'Medium' },
          { value: 'lg', label: 'Large' },
        ],
      },
    ],
  },
  headline_banner: {
    type: 'headline_banner',
    label: 'Headline Banner',
    icon: 'Type',
    description: 'Huge centered uppercase display headline',
    fields: [
      { name: 'headline', label: 'Headline', kind: 'text', maxLength: 120, required: true },
    ],
  },
  campaign_hero: {
    type: 'campaign_hero',
    label: 'Campaign Hero',
    icon: 'Heart',
    description: 'Rounded primary panel with highlighted headline, cut-out PNG, and donation card',
    fields: [
      { name: 'heading', label: 'Main Heading', kind: 'text', maxLength: 160, required: true },
      { name: 'highlightedPart', label: 'Pink Highlighted Text', kind: 'text', maxLength: 120 },
      { name: 'text', label: 'Supporting Text', kind: 'textarea', maxLength: 400 },
      { name: 'mediaId', label: 'Cut-out Person Photo (Transparent PNG)', kind: 'image', help: 'Transparent PNG recommended; transparency is preserved.' },
      { name: 'cardTitle', label: 'Donation Card Title', kind: 'text', maxLength: 120, required: true },
      {
        name: 'amounts',
        label: 'Suggested Amounts',
        kind: 'repeater',
        itemLabelField: 'label',
        maxItems: 8,
        fields: [
          { name: 'amount', label: 'Numeric Amount', kind: 'number', min: 1, max: 10000000 },
          { name: 'label', label: 'Display Label (e.g. ₹500)', kind: 'text', maxLength: 20, required: true },
        ],
      },
      { name: 'allowCustomAmount', label: 'Allow "Other Amount" input', kind: 'toggle' },
      { name: 'buttonLabel', label: 'Donate Button Label', kind: 'text', maxLength: 40, required: true },
    ],
  },
  current_campaigns: {
    type: 'current_campaigns',
    label: 'Current Campaigns',
    icon: 'LayoutGrid',
    description: '3-column campaign cards with Donate Now button',
    fields: [
      { name: 'heading', label: 'Section Heading', kind: 'text', maxLength: 120, required: true },
      { name: 'limit', label: 'Show Latest N Campaigns', kind: 'number', min: 1, max: 12 },
    ],
  },
  giving_mosaic: {
    type: 'giving_mosaic',
    label: 'Giving Mosaic',
    icon: 'Grid',
    description: '3-column grid alternating icon cards and photographs',
    fields: [
      { name: 'heading', label: 'Section Heading', kind: 'text', maxLength: 140, required: true },
      {
        name: 'items',
        label: 'Mosaic Tiles',
        kind: 'repeater',
        itemLabelField: 'title',
        maxItems: 12,
        fields: [
          {
            name: 'kind',
            label: 'Tile Type',
            kind: 'choice',
            options: [
              { value: 'card', label: 'Icon Card' },
              { value: 'photo', label: 'Full Photo' },
            ],
          },
          {
            name: 'icon',
            label: 'Icon (for Card)',
            kind: 'choice',
            options: [
              { value: 'heart', label: 'Heart' },
              { value: 'hand', label: 'Helping Hand' },
              { value: 'shield', label: 'Shield' },
              { value: 'users', label: 'Community' },
              { value: 'sparkles', label: 'Sparkles' },
            ],
          },
          { name: 'title', label: 'Card Title', kind: 'text', maxLength: 100 },
          { name: 'text', label: 'Card Text', kind: 'textarea', maxLength: 300 },
          { name: 'buttonLabel', label: 'Button Label', kind: 'text', maxLength: 40 },
          { name: 'buttonUrl', label: 'Button Link', kind: 'link' },
          { name: 'mediaId', label: 'Photo (for Photo Tile)', kind: 'image' },
        ],
      },
    ],
  },
  our_impact: {
    type: 'our_impact',
    label: 'Our Impact',
    icon: 'Award',
    description: 'Dark section with 4 tinted stat cards and orange report button',
    fields: [
      { name: 'heading', label: 'Section Heading', kind: 'text', maxLength: 120, required: true },
      {
        name: 'stats',
        label: 'Impact Stat Cards',
        kind: 'repeater',
        itemLabelField: 'figure',
        maxItems: 8,
        fields: [
          {
            name: 'icon',
            label: 'Icon',
            kind: 'choice',
            options: [
              { value: 'heart', label: 'Heart' },
              { value: 'hand', label: 'Helping Hand' },
              { value: 'users', label: 'People' },
              { value: 'sparkles', label: 'Sparkles' },
            ],
          },
          { name: 'figure', label: 'Figure (e.g. [Placeholder])', kind: 'text', maxLength: 60, required: true },
          { name: 'description', label: 'Description', kind: 'textarea', maxLength: 200 },
          {
            name: 'tint',
            label: 'Card Tint',
            kind: 'choice',
            options: [
              { value: 'pink', label: 'Soft Pink' },
              { value: 'mint', label: 'Soft Mint' },
              { value: 'lavender', label: 'Soft Lavender' },
              { value: 'rose', label: 'Soft Rose' },
            ],
          },
        ],
      },
      { name: 'reportLabel', label: 'Report Button Label', kind: 'text', maxLength: 60 },
      { name: 'reportUrl', label: 'Report Link', kind: 'link' },
    ],
  },
  action_tiles: {
    type: 'action_tiles',
    label: 'Action Tiles',
    icon: 'PlusSquare',
    description: 'Photo tiles with + expand toggle for description and button',
    fields: [
      { name: 'heading', label: 'Section Heading', kind: 'text', maxLength: 140, required: true },
      {
        name: 'tiles',
        label: 'Tiles (up to 6)',
        kind: 'repeater',
        itemLabelField: 'title',
        maxItems: 9,
        fields: [
          { name: 'title', label: 'Tile Title', kind: 'text', maxLength: 100, required: true },
          { name: 'description', label: 'Expanded Description', kind: 'textarea', maxLength: 300 },
          { name: 'buttonLabel', label: 'Button Label', kind: 'text', maxLength: 40 },
          { name: 'buttonUrl', label: 'Button Link', kind: 'link' },
          { name: 'mediaId', label: 'Tile Photo', kind: 'image' },
        ],
      },
    ],
  },
};

import { describe, it, expect } from 'vitest';
import { BlockSchema, BLOCK_CATALOG, PageBlocksSchema } from '../src/blocks.js';
import { BLOCK_FIELD_SCHEMAS } from '../src/block-fields.js';

describe('Block schemas', () => {
  it('defines all 28 block types in catalog and field schemas', () => {
    expect(BLOCK_CATALOG).toHaveLength(28);
    for (const entry of BLOCK_CATALOG) {
      expect(BLOCK_FIELD_SCHEMAS[entry.type]).toBeDefined();
      expect(BLOCK_FIELD_SCHEMAS[entry.type].fields.length).toBeGreaterThan(0);
    }
  });

  it('validates a hero block and rejects javascript: CTA URLs', () => {
    const valid = BlockSchema.safeParse({
      id: 'b1',
      type: 'hero',
      version: 1,
      hidden: false,
      settings: { background: 'white', spacing: 'normal', alignment: 'left' },
      data: {
        heading: 'Education for All',
        subheading: 'Community learning centers',
        mediaId: null,
        primaryCta: { label: 'Donate', url: '/donate' },
      },
    });
    expect(valid.success).toBe(true);

    const invalid = BlockSchema.safeParse({
      id: 'b2',
      type: 'hero',
      version: 1,
      hidden: false,
      settings: { background: 'white', spacing: 'normal', alignment: 'left' },
      data: {
        heading: 'Bad Hero',
        primaryCta: { label: 'Click', url: 'javascript:alert(1)' },
      },
    });
    expect(invalid.success).toBe(false);
  });

  it('validates video_embed IDs strictly', () => {
    const res = PageBlocksSchema.safeParse([
      {
        id: 'v1',
        type: 'video_embed',
        version: 1,
        hidden: false,
        settings: { background: 'mist', spacing: 'normal', alignment: 'left' },
        data: { provider: 'youtube', videoId: 'bad id with spaces!', title: 'Video' },
      },
    ]);
    expect(res.success).toBe(false);
  });
});

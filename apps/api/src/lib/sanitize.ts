import sanitizeHtml from 'sanitize-html';
import type { Block } from '@citcf/shared';

export function sanitizeRichHtml(dirty: string): string {
  return sanitizeHtml(dirty, {
    allowedTags: [
      'p',
      'br',
      'strong',
      'b',
      'em',
      'i',
      'u',
      's',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'ul',
      'ol',
      'li',
      'blockquote',
      'a',
      'code',
      'pre',
      'hr',
      'span',
      'mark',
      'img',
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel', 'class'],
      img: ['src', 'alt', 'class'],
      span: ['style'],
      mark: ['style', 'data-color'],
    },
    allowedStyles: {
      span: {
        color: [/^#[0-9a-f]{3,6}$/i, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i],
        'font-size': [/^\d+(?:\.\d+)?(?:px|rem|em)$/i],
      },
      mark: {
        'background-color': [/^#[0-9a-f]{3,6}$/i, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i],
      },
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  });
}

export function sanitizeBlocks(blocks: Block[]): Block[] {
  return blocks.map((block) => {
    if (block.type === 'rich_text') {
      return {
        ...block,
        data: {
          ...block.data,
          content: sanitizeRichHtml(block.data.content),
        },
      };
    }
    return block;
  });
}

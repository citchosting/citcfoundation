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
      'h2',
      'h3',
      'h4',
      'ul',
      'ol',
      'li',
      'blockquote',
      'a',
      'code',
      'pre',
      'hr',
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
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

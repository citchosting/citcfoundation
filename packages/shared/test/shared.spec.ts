import { describe, it, expect } from 'vitest';
import { isSafeUrl, normalizeSlug } from '../src/index.js';

describe('shared helpers', () => {
  it('validates safe URLs and rejects javascript: URLs', () => {
    expect(isSafeUrl('/programs/education')).toBe(true);
    expect(isSafeUrl('https://citcfoundation.com')).toBe(true);
    expect(isSafeUrl('mailto:info@citcfoundation.com')).toBe(true);
    expect(isSafeUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeUrl('//evil.com')).toBe(false);
  });

  it('normalizes slugs', () => {
    expect(normalizeSlug(' /Programs/Education & Skills/ ')).toBe('programs/education-skills');
  });
});

import { z } from 'zod';

/** Rejects dangerous URLs like javascript: or data: (except safe relative/http/https/mailto/tel) */
export function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (trimmed.startsWith('#')) return true;
  try {
    const parsed = new URL(trimmed);
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

export const SafeUrlSchema = z.string().refine(isSafeUrl, {
  message: 'URL must be a relative path or use http, https, mailto, or tel',
});

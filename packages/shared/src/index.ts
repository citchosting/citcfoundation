import { z } from 'zod';

export * from './permissions.js';
export * from './blocks.js';

export const RoleSchema = z.enum(['SUPER_ADMIN', 'EDITOR', 'AUTHOR']);
export type Role = z.infer<typeof RoleSchema>;

export const ContentStatusSchema = z.enum(['DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED']);
export type ContentStatus = z.infer<typeof ContentStatusSchema>;

export const PageTemplateSchema = z.enum(['DEFAULT', 'FULL_WIDTH', 'LANDING']);
export type PageTemplate = z.infer<typeof PageTemplateSchema>;

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
}

export interface ApiSuccess<T> {
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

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

export function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-z0-9/-]+/g, '-')
    .replace(/\/{2,}/g, '/')
    .replace(/-{2,}/g, '-');
}

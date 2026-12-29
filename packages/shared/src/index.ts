import { z } from 'zod';

export * from './urls.js';
export * from './permissions.js';
export * from './blocks.js';
export * from './block-fields.js';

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

export function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-z0-9/-]+/g, '-')
    .replace(/\/{2,}/g, '/')
    .replace(/-{2,}/g, '-');
}

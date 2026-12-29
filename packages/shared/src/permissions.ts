import { z } from 'zod';
import type { Role } from './index.js';

export const PermissionSchema = z.enum([
  'dashboard.read',
  'pages.read',
  'pages.write',
  'pages.publish',
  'pages.delete',
  'media.read',
  'media.write',
  'media.delete',
  'albums.read',
  'albums.write',
  'albums.publish',
  'albums.delete',
  'content.read',
  'content.write',
  'content.publish',
  'content.delete',
  'menus.read',
  'menus.write',
  'forms.read',
  'forms.write',
  'forms.delete',
  'redirects.read',
  'redirects.write',
  'settings.read',
  'settings.write',
  'donate.write',
  'users.read',
  'users.write',
  'audit.read',
]);

export type Permission = z.infer<typeof PermissionSchema>;

const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  SUPER_ADMIN: new Set(PermissionSchema.options),
  EDITOR: new Set<Permission>([
    'dashboard.read',
    'pages.read',
    'pages.write',
    'pages.publish',
    'pages.delete',
    'media.read',
    'media.write',
    'media.delete',
    'albums.read',
    'albums.write',
    'albums.publish',
    'albums.delete',
    'content.read',
    'content.write',
    'content.publish',
    'content.delete',
    'menus.read',
    'menus.write',
    'forms.read',
    'forms.write',
    'forms.delete',
    'redirects.read',
    'redirects.write',
    'settings.read',
    'audit.read',
  ]),
  AUTHOR: new Set<Permission>([
    'dashboard.read',
    'pages.read',
    'pages.write',
    'media.read',
    'media.write',
    'albums.read',
    'albums.write',
    'content.read',
    'content.write',
  ]),
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export const LoginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

export const ForgotPasswordSchema = z.object({
  email: z.string().email('Valid email is required'),
});

export const ResetPasswordSchema = z.object({
  token: z.string().min(10, 'Reset token is required'),
  password: z.string().min(12, 'Password must be at least 12 characters'),
});

export const CreateUserSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2).max(100),
  password: z.string().min(12),
  role: z.enum(['SUPER_ADMIN', 'EDITOR', 'AUTHOR']),
});

export const UpdateUserSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  role: z.enum(['SUPER_ADMIN', 'EDITOR', 'AUTHOR']).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(12).optional(),
});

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

export const CustomPermissionsSchema = z.object({
  grant: z.array(PermissionSchema).default([]),
  revoke: z.array(PermissionSchema).default([]),
});

export type CustomPermissions = z.infer<typeof CustomPermissionsSchema>;

export const PERMISSION_GROUPS: Array<{
  group: string;
  items: Array<{ key: Permission; label: string }>;
}> = [
  {
    group: 'Dashboard',
    items: [{ key: 'dashboard.read', label: 'View Dashboard' }],
  },
  {
    group: 'Pages & Editor',
    items: [
      { key: 'pages.read', label: 'View Pages' },
      { key: 'pages.write', label: 'Create & Edit Pages' },
      { key: 'pages.publish', label: 'Publish & Unpublish Pages' },
      { key: 'pages.delete', label: 'Delete / Trash Pages' },
    ],
  },
  {
    group: 'Media Library',
    items: [
      { key: 'media.read', label: 'View Media' },
      { key: 'media.write', label: 'Upload & Edit Media' },
      { key: 'media.delete', label: 'Delete Media' },
    ],
  },
  {
    group: 'Gallery Albums',
    items: [
      { key: 'albums.read', label: 'View Albums' },
      { key: 'albums.write', label: 'Create & Edit Albums' },
      { key: 'albums.publish', label: 'Publish Albums' },
      { key: 'albums.delete', label: 'Delete Albums' },
    ],
  },
  {
    group: 'NGO Content & Campaigns',
    items: [
      { key: 'content.read', label: 'View Content & Campaigns' },
      { key: 'content.write', label: 'Create & Edit Content & Campaigns' },
      { key: 'content.publish', label: 'Publish & Unpublish Content' },
      { key: 'content.delete', label: 'Delete Content & Campaigns' },
    ],
  },
  {
    group: 'Menus & Navigation',
    items: [
      { key: 'menus.read', label: 'View Menus' },
      { key: 'menus.write', label: 'Edit Menus' },
    ],
  },
  {
    group: 'Forms & Newsletter',
    items: [
      { key: 'forms.read', label: 'View Submissions & Subscribers' },
      { key: 'forms.write', label: 'Edit Notes & Add Subscribers' },
      { key: 'forms.delete', label: 'Delete Submissions & Subscribers' },
    ],
  },
  {
    group: 'Settings, Redirects & Donations',
    items: [
      { key: 'redirects.read', label: 'View Redirects' },
      { key: 'redirects.write', label: 'Manage Redirects' },
      { key: 'settings.read', label: 'View Settings' },
      { key: 'settings.write', label: 'Edit Site, Theme & SEO Settings' },
      { key: 'donate.write', label: 'Edit Donation / Bank / UPI Details' },
    ],
  },
  {
    group: 'Users & Audit Logs',
    items: [
      { key: 'users.read', label: 'View Users' },
      { key: 'users.write', label: 'Create, Edit & Assign Permissions' },
      { key: 'audit.read', label: 'View Audit Logs' },
    ],
  },
];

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

export function getDefaultPermissions(role: Role): Permission[] {
  return Array.from(ROLE_PERMISSIONS[role] ?? []);
}

export function resolveEffectivePermissions(
  role: Role,
  customPermissions?: CustomPermissions | null,
): Permission[] {
  const effective = new Set<Permission>(ROLE_PERMISSIONS[role] ?? []);
  if (customPermissions?.grant) {
    for (const p of customPermissions.grant) effective.add(p);
  }
  if (customPermissions?.revoke) {
    for (const p of customPermissions.revoke) effective.delete(p);
  }
  return Array.from(effective);
}

export function hasPermission(
  role: Role,
  permission: Permission,
  customPermissions?: CustomPermissions | null,
): boolean {
  if (customPermissions?.revoke?.includes(permission)) return false;
  if (customPermissions?.grant?.includes(permission)) return true;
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
  isActive: z.boolean().optional(),
  customPermissions: CustomPermissionsSchema.nullable().optional(),
});

export const UpdateUserSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  role: z.enum(['SUPER_ADMIN', 'EDITOR', 'AUTHOR']).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(12).optional(),
  customPermissions: CustomPermissionsSchema.nullable().optional(),
  unlock: z.boolean().optional(),
});

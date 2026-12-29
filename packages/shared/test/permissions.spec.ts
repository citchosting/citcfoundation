import { describe, it, expect } from 'vitest';
import { hasPermission } from '../src/permissions.js';

describe('RBAC permissions', () => {
  it('grants SUPER_ADMIN all permissions including users and donate', () => {
    expect(hasPermission('SUPER_ADMIN', 'users.write')).toBe(true);
    expect(hasPermission('SUPER_ADMIN', 'donate.write')).toBe(true);
    expect(hasPermission('SUPER_ADMIN', 'settings.write')).toBe(true);
    expect(hasPermission('SUPER_ADMIN', 'pages.publish')).toBe(true);
  });

  it('grants EDITOR content/publish/menus but denies users, settings.write, donate.write', () => {
    expect(hasPermission('EDITOR', 'pages.publish')).toBe(true);
    expect(hasPermission('EDITOR', 'menus.write')).toBe(true);
    expect(hasPermission('EDITOR', 'users.write')).toBe(false);
    expect(hasPermission('EDITOR', 'settings.write')).toBe(false);
    expect(hasPermission('EDITOR', 'donate.write')).toBe(false);
  });

  it('grants AUTHOR draft write only and denies publish and delete', () => {
    expect(hasPermission('AUTHOR', 'pages.write')).toBe(true);
    expect(hasPermission('AUTHOR', 'media.write')).toBe(true);
    expect(hasPermission('AUTHOR', 'pages.publish')).toBe(false);
    expect(hasPermission('AUTHOR', 'pages.delete')).toBe(false);
    expect(hasPermission('AUTHOR', 'users.read')).toBe(false);
  });
});

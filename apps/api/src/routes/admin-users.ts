import { Router, type Router as ExpressRouter } from 'express';
import argon2 from 'argon2';
import { Prisma } from '../../../../generated/prisma/client.js';
import { CreateUserSchema, UpdateUserSchema } from '@citcf/shared';
import { getPrisma } from '../db.js';
import { recordAuditLog } from '../lib/audit.js';
import { requirePermission, type RequestWithAuth } from '../middleware/auth.js';

export const adminUsersRouter: ExpressRouter = Router();

adminUsersRouter.get('/', requirePermission('users.read'), async (_req, res) => {
  const prisma = getPrisma();
  const users = await prisma.user.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      customPermissions: true,
      failedLoginAttempts: true,
      lockedUntil: true,
      lastLoginAt: true,
      createdAt: true,
    },
  });
  res.json({ data: users });
});

adminUsersRouter.post('/', requirePermission('users.write'), async (req: RequestWithAuth, res) => {
  const parsed = CreateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid user payload',
        details: parsed.error.flatten(),
      },
    });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const prisma = getPrisma();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && !existing.deletedAt) {
    res.status(409).json({
      error: { code: 'CONFLICT', message: 'A user with this email already exists' },
    });
    return;
  }

  const passwordHash = await argon2.hash(parsed.data.password, { type: argon2.argon2id });
  const user = await prisma.user.create({
    data: {
      email,
      name: parsed.data.name.trim(),
      passwordHash,
      role: parsed.data.role,
      isActive: parsed.data.isActive ?? true,
      ...(parsed.data.customPermissions !== undefined && parsed.data.customPermissions !== null
        ? { customPermissions: parsed.data.customPermissions as Prisma.InputJsonValue }
        : {}),
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      customPermissions: true,
      failedLoginAttempts: true,
      lockedUntil: true,
      createdAt: true,
    },
  });

  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'user.create',
    resource: 'user',
    resourceId: user.id,
    summary: `Created user ${user.email} (${user.role})`,
    after: { email: user.email, role: user.role },
    ip: req.ip,
  });

  res.status(201).json({ data: user });
});

adminUsersRouter.patch('/:id', requirePermission('users.write'), async (req: RequestWithAuth, res) => {
  const parsed = UpdateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid user update payload',
        details: parsed.error.flatten(),
      },
    });
    return;
  }

  const id = String(req.params.id);
  const prisma = getPrisma();
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'User not found' },
    });
    return;
  }

  const updateData: Prisma.UserUpdateInput = {};

  if (parsed.data.name !== undefined) updateData.name = parsed.data.name.trim();
  if (parsed.data.role !== undefined) updateData.role = parsed.data.role;
  if (parsed.data.isActive !== undefined) updateData.isActive = parsed.data.isActive;
  if (parsed.data.customPermissions !== undefined) {
    updateData.customPermissions =
      parsed.data.customPermissions === null
        ? Prisma.DbNull
        : (parsed.data.customPermissions as Prisma.InputJsonValue);
  }
  if (parsed.data.unlock) {
    updateData.failedLoginAttempts = 0;
    updateData.lockedUntil = null;
  }
  if (parsed.data.password !== undefined) {
    updateData.passwordHash = await argon2.hash(parsed.data.password, { type: argon2.argon2id });
  }

  const updated = await prisma.user.update({
    where: { id },
    data: updateData,
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      customPermissions: true,
      failedLoginAttempts: true,
      lockedUntil: true,
      lastLoginAt: true,
      createdAt: true,
    },
  });

  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'user.update',
    resource: 'user',
    resourceId: id,
    summary: `Updated user ${updated.email}`,
    before: { role: existing.role, isActive: existing.isActive },
    after: { role: updated.role, isActive: updated.isActive },
    ip: req.ip,
  });

  res.json({ data: updated });
});

adminUsersRouter.delete('/:id', requirePermission('users.write'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  if (req.authUser?.id === id) {
    res.status(400).json({
      error: { code: 'CANNOT_DELETE_SELF', message: 'You cannot delete your own account' },
    });
    return;
  }

  const prisma = getPrisma();
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'User not found' },
    });
    return;
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    }),
    prisma.session.deleteMany({ where: { userId: id } }),
  ]);

  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'user.delete',
    resource: 'user',
    resourceId: id,
    summary: `Soft-deleted user ${existing.email}`,
    ip: req.ip,
  });

  res.json({ data: { ok: true } });
});

adminUsersRouter.post('/:id/revoke-sessions', requirePermission('users.write'), async (req: RequestWithAuth, res) => {
  const id = String(req.params.id);
  const prisma = getPrisma();
  const existing = await prisma.user.findFirst({ where: { id, deletedAt: null } });
  if (!existing) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found' } });
    return;
  }

  const deleted = await prisma.session.deleteMany({ where: { userId: id } });
  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'user.sessions_revoked',
    resource: 'user',
    resourceId: id,
    summary: `Revoked ${deleted.count} active session(s) for ${existing.email}`,
    ip: req.ip,
  });

  res.json({ data: { ok: true, revokedCount: deleted.count } });
});

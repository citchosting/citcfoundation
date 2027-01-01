import type { NextFunction, Request, Response } from 'express';
import { hasPermission, type CustomPermissions, type Permission, type Role } from '@citcf/shared';
import { getPrisma } from '../db.js';
import { hashToken } from '../lib/crypto.js';

export const SESSION_COOKIE_NAME = 'citcf_sid';
export const CSRF_COOKIE_NAME = 'citcf_csrf';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  customPermissions?: CustomPermissions | null;
}

export interface RequestWithAuth extends Request {
  authUser?: AuthenticatedUser;
  authSessionId?: string;
  csrfToken?: string;
}

export async function requireAuth(
  req: RequestWithAuth,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const rawSid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (!rawSid) {
    res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
    });
    return;
  }

  const sessionId = hashToken(rawSid);
  const prisma = getPrisma();
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          customPermissions: true,
          isActive: true,
          deletedAt: true,
        },
      },
    },
  });

  if (
    !session ||
    session.expiresAt <= new Date() ||
    !session.user.isActive ||
    session.user.deletedAt
  ) {
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.clearCookie(CSRF_COOKIE_NAME, { path: '/' });
    res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'Session expired or invalid' },
    });
    return;
  }

  req.authUser = {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role as Role,
    customPermissions: (session.user.customPermissions as CustomPermissions | null) ?? null,
  };
  req.authSessionId = session.id;
  req.csrfToken = session.csrfToken;
  next();
}

export function requireCsrf(
  req: RequestWithAuth,
  res: Response,
  next: NextFunction,
): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  const headerToken = req.get('x-csrf-token');
  if (!req.csrfToken || !headerToken || headerToken !== req.csrfToken) {
    res.status(403).json({
      error: { code: 'CSRF_INVALID', message: 'Invalid or missing CSRF token' },
    });
    return;
  }

  next();
}

export function requirePermission(permission: Permission) {
  return (req: RequestWithAuth, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
      });
      return;
    }

    if (!hasPermission(req.authUser.role, permission, req.authUser.customPermissions)) {
      res.status(403).json({
        error: { code: 'FORBIDDEN', message: 'Insufficient permissions' },
      });
      return;
    }

    next();
  };
}

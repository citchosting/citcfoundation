import { Router, type Router as ExpressRouter } from 'express';
import rateLimit from 'express-rate-limit';
import argon2 from 'argon2';
import { loadConfig } from '@citcf/config';
import { ForgotPasswordSchema, LoginSchema, ResetPasswordSchema } from '@citcf/shared';
import { getPrisma } from '../db.js';
import { generateToken, hashToken } from '../lib/crypto.js';
import { sendMail } from '../lib/mail.js';
import { recordAuditLog } from '../lib/audit.js';
import {
  CSRF_COOKIE_NAME,
  requireAuth,
  requireCsrf,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  type RequestWithAuth,
} from '../middleware/auth.js';

const MAX_FAILED_ATTEMPTS = 10;
const LOCKOUT_MS = 15 * 60 * 1000;

export const authRouter: ExpressRouter = Router();

const config = loadConfig();

const loginLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: config.NODE_ENV === 'test' ? 100 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many login attempts. Please try again in a minute.',
    },
  },
});

authRouter.post('/login', loginLimiter, async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid login payload',
        details: parsed.error.flatten(),
      },
    });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const prisma = getPrisma();
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || user.deletedAt) {
    res.status(401).json({
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
    });
    return;
  }

  if (!user.isActive) {
    res.status(403).json({
      error: { code: 'ACCOUNT_INACTIVE', message: 'Account is deactivated' },
    });
    return;
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    res.status(429).json({
      error: {
        code: 'ACCOUNT_LOCKED',
        message: 'Account temporarily locked due to repeated failed logins. Try again later.',
      },
    });
    return;
  }

  const valid = await argon2.verify(user.passwordHash, parsed.data.password);
  if (!valid) {
    const nextAttempts = user.failedLoginAttempts + 1;
    const lockedUntil = nextAttempts >= MAX_FAILED_ATTEMPTS ? new Date(Date.now() + LOCKOUT_MS) : null;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: nextAttempts,
        lockedUntil,
      },
    });
    res.status(401).json({
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
    });
    return;
  }

  const rawSid = generateToken(32);
  const sessionId = hashToken(rawSid);
  const csrfToken = generateToken(24);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    }),
    prisma.session.create({
      data: {
        id: sessionId,
        userId: user.id,
        csrfToken,
        ip: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
        expiresAt,
      },
    }),
  ]);

  await recordAuditLog({
    userId: user.id,
    action: 'auth.login',
    resource: 'user',
    resourceId: user.id,
    summary: `User ${user.email} signed in`,
    ip: req.ip,
  });

  const isProd = config.NODE_ENV === 'production';
  res.cookie(SESSION_COOKIE_NAME, rawSid, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS,
  });
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS,
  });

  res.json({
    data: {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        customPermissions: user.customPermissions ?? null,
      },
      csrfToken,
    },
  });
});

authRouter.post('/logout', requireAuth, requireCsrf, async (req: RequestWithAuth, res) => {
  const prisma = getPrisma();
  if (req.authSessionId) {
    await prisma.session.deleteMany({ where: { id: req.authSessionId } });
  }
  if (req.authUser) {
    await recordAuditLog({
      userId: req.authUser.id,
      action: 'auth.logout',
      resource: 'user',
      resourceId: req.authUser.id,
      summary: `User ${req.authUser.email} signed out`,
      ip: req.ip,
    });
  }
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
  res.clearCookie(CSRF_COOKIE_NAME, { path: '/' });
  res.json({ data: { ok: true } });
});

authRouter.get('/me', requireAuth, (req: RequestWithAuth, res) => {
  res.json({
    data: {
      user: req.authUser,
      csrfToken: req.csrfToken,
    },
  });
});

authRouter.post('/forgot', loginLimiter, async (req, res) => {
  const parsed = ForgotPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Valid email is required' },
    });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const prisma = getPrisma();
  const user = await prisma.user.findUnique({ where: { email } });

  if (user && user.isActive && !user.deletedAt) {
    const rawToken = generateToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    const resetUrl = `${config.APP_URL}/admin/reset-password?token=${encodeURIComponent(rawToken)}`;
    await sendMail({
      to: user.email,
      subject: 'CITC Foundation Admin — Password Reset',
      text: `Reset your password using this link (valid for 1 hour): ${resetUrl}`,
    });
  }

  res.json({ data: { ok: true } });
});

authRouter.post('/reset', loginLimiter, async (req, res) => {
  const parsed = ResetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid reset payload',
        details: parsed.error.flatten(),
      },
    });
    return;
  }

  const tokenHash = hashToken(parsed.data.token);
  const prisma = getPrisma();
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!record || record.usedAt || record.expiresAt <= new Date() || record.user.deletedAt) {
    res.status(400).json({
      error: { code: 'INVALID_TOKEN', message: 'Reset token is invalid or expired' },
    });
    return;
  }

  const passwordHash = await argon2.hash(parsed.data.password, { type: argon2.argon2id });

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
    }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.session.deleteMany({
      where: { userId: record.userId },
    }),
  ]);

  await recordAuditLog({
    userId: record.userId,
    action: 'auth.password_reset',
    resource: 'user',
    resourceId: record.userId,
    summary: `Password reset completed for ${record.user.email}`,
    ip: req.ip,
  });

  res.json({ data: { ok: true } });
});

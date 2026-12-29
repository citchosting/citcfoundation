import { Router, type Router as ExpressRouter } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { loadConfig } from '@citcf/config';
import { getPrisma } from '../db.js';
import { hashToken } from '../lib/crypto.js';

export const publicNewsletterRouter: ExpressRouter = Router();

const config = loadConfig();
const subscribeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: config.NODE_ENV === 'test' ? 100 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: { code: 'RATE_LIMITED', message: 'Too many requests. Please wait a minute.' },
  },
});

const SubscribeSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  consent: z.literal(true, {
    error: 'Consent is required to subscribe',
  }),
  consentText: z
    .string()
    .max(300)
    .default('I agree to receive occasional updates from CITC Foundation.'),
});

publicNewsletterRouter.post('/subscribe', subscribeLimiter, async (req, res) => {
  const parsed = SubscribeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Invalid subscription request',
      },
    });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const prisma = getPrisma();
  const existing = await prisma.newsletterSubscriber.findUnique({ where: { email } });

  if (existing && !existing.deletedAt) {
    res.status(409).json({
      error: { code: 'ALREADY_SUBSCRIBED', message: 'This email is already subscribed.' },
    });
    return;
  }

  const subscriber = existing
    ? await prisma.newsletterSubscriber.update({
        where: { id: existing.id },
        data: {
          deletedAt: null,
          consentText: parsed.data.consentText,
          subscribedAt: new Date(),
          ipHash: req.ip ? hashToken(req.ip) : null,
        },
      })
    : await prisma.newsletterSubscriber.create({
        data: {
          email,
          consentText: parsed.data.consentText,
          ipHash: req.ip ? hashToken(req.ip) : null,
        },
      });

  res.status(201).json({ data: { id: subscriber.id, ok: true } });
});

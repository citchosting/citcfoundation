import { Router, type Router as ExpressRouter } from 'express';
import rateLimit from 'express-rate-limit';
import { loadConfig } from '@citcf/config';
import type { Prisma } from '../../../../generated/prisma/client.js';
import { getPrisma } from '../db.js';
import { hashToken } from '../lib/crypto.js';
import { sendMail } from '../lib/mail.js';

export const publicFormsRouter: ExpressRouter = Router();

const config = loadConfig();
const submitLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: config.NODE_ENV === 'test' ? 100 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: { code: 'RATE_LIMITED', message: 'Too many submissions. Please wait a minute.' },
  },
});

publicFormsRouter.get('/:key', async (req, res) => {
  const key = String(req.params.key);
  const prisma = getPrisma();
  const form = await prisma.form.findFirst({
    where: { key, status: 'PUBLISHED', deletedAt: null },
    select: {
      id: true,
      key: true,
      title: true,
      description: true,
      fields: true,
      consentText: true,
    },
  });
  if (!form) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Form not found' } });
    return;
  }
  res.json({
    data: {
      ...form,
      turnstileSiteKey: config.TURNSTILE_SITE_KEY || null,
    },
  });
});

publicFormsRouter.post('/:key/submit', submitLimiter, async (req, res) => {
  const key = String(req.params.key);
  const body = (req.body ?? {}) as Record<string, unknown>;

  // Honeypot check
  if (typeof body._hp === 'string' && body._hp.trim() !== '') {
    res.json({ data: { ok: true } });
    return;
  }

  // Optional Turnstile verification
  if (config.TURNSTILE_SECRET) {
    const token = typeof body.turnstileToken === 'string' ? body.turnstileToken : '';
    if (!token) {
      res.status(400).json({ error: { code: 'CAPTCHA_REQUIRED', message: 'Verification required' } });
      return;
    }
    const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        secret: config.TURNSTILE_SECRET,
        response: token,
      }),
    });
    const verifyJson = (await verifyRes.json()) as { success?: boolean };
    if (!verifyJson.success) {
      res.status(400).json({ error: { code: 'CAPTCHA_FAILED', message: 'Verification failed' } });
      return;
    }
  }

  const prisma = getPrisma();
  const form = await prisma.form.findFirst({
    where: { key, status: 'PUBLISHED', deletedAt: null },
  });
  if (!form) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Form not found' } });
    return;
  }

  const fields = (form.fields as Array<{ name: string; label: string; required?: boolean }>) ?? [];
  const cleanData: Record<string, string> = {};
  for (const field of fields) {
    const val = typeof body[field.name] === 'string' ? body[field.name] as string : '';
    if (field.required && !val.trim()) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: `${field.label} is required` },
      });
      return;
    }
    cleanData[field.name] = val.trim().slice(0, 4000);
  }

  // Save to database FIRST so a mail failure loses nothing
  const submission = await prisma.formSubmission.create({
    data: {
      formId: form.id,
      data: cleanData as Prisma.InputJsonValue,
      ipHash: req.ip ? hashToken(req.ip) : null,
      emailSent: false,
    },
  });

  // Attempt SMTP notification
  const siteSetting = await prisma.setting.findUnique({ where: { key: 'site' } });
  const siteEmail = (siteSetting?.value as { email?: string } | undefined)?.email;
  const recipient = form.notifyEmail || siteEmail;

  if (recipient) {
    try {
      const summaryLines = fields.map((f) => `${f.label}: ${cleanData[f.name] ?? ''}`).join('\n');
      await sendMail({
        to: recipient,
        subject: `[CITC Foundation] New "${form.title}" submission`,
        text: `${summaryLines}\n\nSubmitted at: ${submission.createdAt.toISOString()}`,
      });
      await prisma.formSubmission.update({
        where: { id: submission.id },
        data: { emailSent: true },
      });
    } catch (err) {
      await prisma.formSubmission.update({
        where: { id: submission.id },
        data: { emailError: err instanceof Error ? err.message : 'Mail failed' },
      });
    }
  }

  res.status(201).json({ data: { id: submission.id, ok: true } });
});

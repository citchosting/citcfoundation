import { join } from 'node:path';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import pino from 'pino';
import { pinoHttp } from 'pino-http';
import { loadConfig } from '@citcf/config';
import { requireAuth, requireCsrf } from './middleware/auth.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { adminUsersRouter } from './routes/admin-users.js';
import { adminAuditRouter } from './routes/admin-audit.js';
import { adminDashboardRouter } from './routes/admin-dashboard.js';
import { adminMediaRouter } from './routes/admin-media.js';
import { adminPagesRouter } from './routes/admin-pages.js';
import { publicPagesRouter } from './routes/public-pages.js';
import { publicSiteRouter } from './routes/public-site.js';
import { adminMenusRouter } from './routes/admin-menus.js';
import { adminSettingsRouter } from './routes/admin-settings.js';
import { adminRedirectsRouter } from './routes/admin-redirects.js';
import { adminAlbumsRouter } from './routes/admin-albums.js';
import { publicAlbumsRouter } from './routes/public-albums.js';
import { adminContentRouter } from './routes/admin-content.js';
import { publicContentRouter } from './routes/public-content.js';
import { adminFormsRouter } from './routes/admin-forms.js';
import { publicFormsRouter } from './routes/public-forms.js';

export function createApp(): Express {
  const config = loadConfig();
  const logger = pino({
    level: config.NODE_ENV === 'test' ? 'silent' : 'info',
  });

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'"],
          frameSrc: ["'self'", 'https://www.youtube.com', 'https://player.vimeo.com'],
        },
      },
    }),
  );

  app.use(pinoHttp({ logger }));
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));

  // Serve only processed public uploads (never originals/)
  app.use(
    '/uploads',
    express.static(join(config.UPLOAD_DIR, 'public'), {
      maxAge: '365d',
      immutable: true,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    }),
  );

  app.use('/api/v1/health', healthRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/public/pages', publicPagesRouter);
  app.use('/api/v1/public/albums', publicAlbumsRouter);
  app.use('/api/v1/public/content', publicContentRouter);
  app.use('/api/v1/public/forms', publicFormsRouter);
  app.use('/api/v1/public', publicSiteRouter);

  app.use('/api/v1/admin', requireAuth, requireCsrf);
  app.use('/api/v1/admin/dashboard', adminDashboardRouter);
  app.use('/api/v1/admin/users', adminUsersRouter);
  app.use('/api/v1/admin/audit-logs', adminAuditRouter);
  app.use('/api/v1/admin/media', adminMediaRouter);
  app.use('/api/v1/admin/pages', adminPagesRouter);
  app.use('/api/v1/admin/menus', adminMenusRouter);
  app.use('/api/v1/admin/settings', adminSettingsRouter);
  app.use('/api/v1/admin/redirects', adminRedirectsRouter);
  app.use('/api/v1/admin/albums', adminAlbumsRouter);
  app.use('/api/v1/admin/content', adminContentRouter);
  app.use('/api/v1/admin/forms', adminFormsRouter);

  // 404 for unknown API routes
  app.use('/api/v1', (_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'API endpoint not found',
      },
    });
  });

  // Global error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    logger.error({ err }, 'Unhandled error');
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
      },
    });
  });

  return app;
}

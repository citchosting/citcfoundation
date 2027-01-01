import { Router, type Router as ExpressRouter } from 'express';
import { getPrisma } from '../db.js';
import { requirePermission } from '../middleware/auth.js';

export const adminDashboardRouter: ExpressRouter = Router();

adminDashboardRouter.get('/', requirePermission('dashboard.read'), async (_req, res) => {
  const prisma = getPrisma();
  const [
    publishedPages,
    draftPages,
    scheduledPages,
    publishedPrograms,
    publishedCampaigns,
    publishedPosts,
    publishedAlbums,
    mediaFiles,
    newsletterSubscribers,
    unreadSubmissions,
    unreadContact,
    unreadVolunteer,
    recentContact,
    recentVolunteer,
    recentChanges,
  ] = await Promise.all([
    prisma.page.count({ where: { status: 'PUBLISHED', deletedAt: null } }),
    prisma.page.count({ where: { status: 'DRAFT', deletedAt: null } }),
    prisma.page.count({ where: { status: 'SCHEDULED', deletedAt: null } }),
    prisma.program.count({ where: { status: 'PUBLISHED', deletedAt: null } }),
    prisma.campaign.count({ where: { status: 'PUBLISHED', deletedAt: null } }),
    prisma.post.count({ where: { status: 'PUBLISHED', deletedAt: null } }),
    prisma.album.count({ where: { status: 'PUBLISHED', deletedAt: null } }),
    prisma.media.count({ where: { deletedAt: null } }),
    prisma.newsletterSubscriber.count(),
    prisma.formSubmission.count({ where: { isRead: false, deletedAt: null } }),
    prisma.formSubmission.count({ where: { isRead: false, deletedAt: null, form: { key: 'contact' } } }),
    prisma.formSubmission.count({ where: { isRead: false, deletedAt: null, form: { key: 'volunteer' } } }),
    prisma.formSubmission.findMany({
      where: { deletedAt: null, form: { key: 'contact' } },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { id: true, data: true, isRead: true, createdAt: true },
    }),
    prisma.formSubmission.findMany({
      where: { deletedAt: null, form: { key: 'volunteer' } },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { id: true, data: true, isRead: true, createdAt: true },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { user: { select: { name: true, email: true } } },
    }),
  ]);

  res.json({
    data: {
      counts: {
        publishedPages,
        draftPages,
        scheduledPages,
        publishedPrograms,
        publishedCampaigns,
        publishedPosts,
        publishedAlbums,
        mediaFiles,
        newsletterSubscribers,
        unreadSubmissions,
        unreadContact,
        unreadVolunteer,
      },
      recentSubmissions: {
        contact: recentContact,
        volunteer: recentVolunteer,
      },
      recentChanges,
    },
  });
});

import { Router, type Router as ExpressRouter } from 'express';
import { z } from 'zod';
import { SafeUrlSchema } from '@citcf/shared';
import { getPrisma } from '../db.js';
import { recordAuditLog } from '../lib/audit.js';
import { requirePermission, type RequestWithAuth } from '../middleware/auth.js';

export const adminMenusRouter: ExpressRouter = Router();

const MenuItemInputSchema = z.object({
  id: z.string().optional(),
  parentId: z.string().nullable().default(null),
  label: z.string().min(1).max(80),
  linkType: z.enum(['PAGE', 'POST', 'PROGRAM', 'ALBUM', 'CAMPAIGN', 'EXTERNAL']),
  targetId: z.string().nullable().default(null),
  externalUrl: SafeUrlSchema.nullable().optional(),
  openInNewTab: z.boolean().default(false),
  sortOrder: z.number().int().min(0),
});

adminMenusRouter.get('/', requirePermission('menus.read'), async (_req, res) => {
  const prisma = getPrisma();
  const [menus, pages, programs, albums, posts, campaigns] = await Promise.all([
    prisma.menu.findMany({
      include: {
        items: { orderBy: { sortOrder: 'asc' } },
      },
    }),
    prisma.page.findMany({ where: { deletedAt: null }, select: { id: true, title: true, slug: true, status: true } }),
    prisma.program.findMany({ where: { deletedAt: null }, select: { id: true, title: true, slug: true, status: true } }),
    prisma.album.findMany({ where: { deletedAt: null }, select: { id: true, title: true, slug: true, status: true } }),
    prisma.post.findMany({ where: { deletedAt: null }, select: { id: true, title: true, slug: true, status: true } }),
    prisma.campaign.findMany({ where: { deletedAt: null }, select: { id: true, title: true, slug: true, status: true } }),
  ]);

  res.json({
    data: {
      menus,
      targets: { pages, programs, albums, posts, campaigns },
    },
  });
});

adminMenusRouter.put('/:key', requirePermission('menus.write'), async (req: RequestWithAuth, res) => {
  const key = String(req.params.key);
  const parsed = z.object({ items: z.array(MenuItemInputSchema).max(60) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Invalid menu items', details: parsed.error.flatten() },
    });
    return;
  }

  const prisma = getPrisma();
  const menu = await prisma.menu.findUnique({ where: { key } });
  if (!menu) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Menu not found' } });
    return;
  }

  // Enforce max 2 levels
  const items = parsed.data.items;
  const topLevelIds = new Set(items.filter((i) => !i.parentId && i.id).map((i) => i.id!));
  for (const item of items) {
    if (item.parentId && !topLevelIds.has(item.parentId)) {
      res.status(400).json({
        error: { code: 'MAX_DEPTH_EXCEEDED', message: 'Menu items support at most two levels' },
      });
      return;
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.menuItem.deleteMany({ where: { menuId: menu.id } });
    const idMap = new Map<string, string>();

    // Insert top-level items first
    for (const item of items.filter((i) => !i.parentId)) {
      const created = await tx.menuItem.create({
        data: {
          menuId: menu.id,
          parentId: null,
          label: item.label.trim(),
          linkType: item.linkType,
          targetId: item.targetId,
          externalUrl: item.externalUrl ?? null,
          openInNewTab: item.openInNewTab,
          sortOrder: item.sortOrder,
        },
      });
      if (item.id) idMap.set(item.id, created.id);
    }

    // Insert children
    for (const item of items.filter((i) => Boolean(i.parentId))) {
      const mappedParent = idMap.get(item.parentId!) ?? null;
      await tx.menuItem.create({
        data: {
          menuId: menu.id,
          parentId: mappedParent,
          label: item.label.trim(),
          linkType: item.linkType,
          targetId: item.targetId,
          externalUrl: item.externalUrl ?? null,
          openInNewTab: item.openInNewTab,
          sortOrder: item.sortOrder,
        },
      });
    }
  });

  await recordAuditLog({
    userId: req.authUser?.id,
    action: 'menu.update',
    resource: 'menu',
    resourceId: menu.id,
    summary: `Updated "${key}" menu (${items.length} items)`,
    ip: req.ip,
  });

  const updated = await prisma.menu.findUnique({
    where: { key },
    include: { items: { orderBy: { sortOrder: 'asc' } } },
  });
  res.json({ data: updated });
});

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { requireCsrf } from '../middleware/csrf.js';
import { validateBody } from '../middleware/validate.js';

export const settingsRouter = Router();

const updateSettingsSchema = z.object({
  retentionDays: z.number().int().min(7).max(365).optional(),
  instagramFilterOnly: z.boolean().optional(),
  purgeExpiredNow: z.boolean().optional(),
});

settingsRouter.patch(
  '/',
  requireCsrf,
  requireAuth,
  validateBody(updateSettingsSchema),
  async (req, res, next) => {
    try {
      const { retentionDays, instagramFilterOnly, purgeExpiredNow } = req.body as z.infer<
        typeof updateSettingsSchema
      >;

      const updatedUser = await prisma.user.update({
        where: { id: req.user!.id },
        data: {
          ...(retentionDays !== undefined ? { retentionDays } : {}),
          ...(instagramFilterOnly !== undefined ? { instagramFilterOnly } : {}),
        },
        select: {
          id: true,
          username: true,
          retentionDays: true,
          instagramFilterOnly: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      let purgedEvents = 0;
      if (purgeExpiredNow) {
        const links = await prisma.trackingLink.findMany({
          where: { userId: req.user!.id },
          select: { id: true },
        });
        const linkIds = links.map((l) => l.id);
        if (linkIds.length > 0) {
          const cutoff = new Date(
            Date.now() - updatedUser.retentionDays * 24 * 60 * 60 * 1000
          );
          const result = await prisma.visitEvent.deleteMany({
            where: {
              trackingLinkId: { in: linkIds },
              visitedAt: { lt: cutoff },
            },
          });
          purgedEvents = result.count;
        }
      }

      res.json({ user: updatedUser, purgedEvents });
    } catch (err) {
      next(err);
    }
  }
);

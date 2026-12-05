import { Request, Router } from 'express';
import { z } from 'zod';
import { generateTrackingSlug } from '../lib/crypto.js';
import { resolvePublicOrigin } from '../lib/origin.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { requireCsrf } from '../middleware/csrf.js';
import { validateBody } from '../middleware/validate.js';

export const linksRouter = Router();

const createLinkSchema = z.object({
  label: z.string().trim().min(1).max(40).default('Instagram Bio'),
});

const updateLinkSchema = z
  .object({
    enabled: z.boolean().optional(),
    label: z.string().trim().min(1).max(40).optional(),
  })
  .refine((d) => d.enabled !== undefined || d.label !== undefined, {
    message: 'At least one field (enabled or label) is required',
  });

function formatLink(
  link: {
    id: string;
    userId: string;
    slug: string;
    label: string;
    enabled: boolean;
    createdAt: Date;
    updatedAt: Date;
    _count?: { visitEvents: number };
  },
  req: Request
) {
  const base = resolvePublicOrigin(req);
  return {
    id: link.id,
    slug: link.slug,
    label: link.label,
    enabled: link.enabled,
    url: `${base}/u/${link.slug}`,
    createdAt: link.createdAt,
    updatedAt: link.updatedAt,
    totalEvents: link._count?.visitEvents ?? 0,
  };
}

async function createUniqueSlug(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = generateTrackingSlug(8);
    const existing = await prisma.trackingLink.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  return generateTrackingSlug(12);
}

linksRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const links = await prisma.trackingLink.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'asc' },
      include: {
        _count: {
          select: {
            visitEvents: { where: { isBot: false } },
          },
        },
      },
    });

    res.json({
      links: links.map((link) => formatLink(link, req)),
    });
  } catch (err) {
    next(err);
  }
});

linksRouter.post(
  '/',
  requireCsrf,
  requireAuth,
  validateBody(createLinkSchema),
  async (req, res, next) => {
    try {
      const existingCount = await prisma.trackingLink.count({
        where: { userId: req.user!.id },
      });

      if (existingCount >= 5) {
        res.status(400).json({ error: 'Maximum of 5 tracking links per account reached' });
        return;
      }

      const { label } = req.body as z.infer<typeof createLinkSchema>;
      const slug = await createUniqueSlug();

      const created = await prisma.trackingLink.create({
        data: {
          userId: req.user!.id,
          slug,
          label,
          enabled: true,
        },
        include: {
          _count: {
            select: { visitEvents: true },
          },
        },
      });

      res.status(201).json({ link: formatLink(created, req) });
    } catch (err) {
      next(err);
    }
  }
);

linksRouter.patch(
  '/:id',
  requireCsrf,
  requireAuth,
  validateBody(updateLinkSchema),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.trackingLink.findFirst({
        where: { id, userId: req.user!.id },
      });

      if (!existing) {
        res.status(404).json({ error: 'Tracking link not found' });
        return;
      }

      const { enabled, label } = req.body as z.infer<typeof updateLinkSchema>;

      const updated = await prisma.trackingLink.update({
        where: { id: existing.id },
        data: {
          ...(enabled !== undefined ? { enabled } : {}),
          ...(label !== undefined ? { label } : {}),
        },
        include: {
          _count: {
            select: {
              visitEvents: { where: { isBot: false } },
            },
          },
        },
      });

      res.json({ link: formatLink(updated, req) });
    } catch (err) {
      next(err);
    }
  }
);

linksRouter.post('/:id/rotate', requireCsrf, requireAuth, async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.trackingLink.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!existing) {
      res.status(404).json({ error: 'Tracking link not found' });
      return;
    }

    const newSlug = await createUniqueSlug();

    const updated = await prisma.trackingLink.update({
      where: { id: existing.id },
      data: { slug: newSlug },
      include: {
        _count: {
          select: {
            visitEvents: { where: { isBot: false } },
          },
        },
      },
    });

    res.json({ link: formatLink(updated, req) });
  } catch (err) {
    next(err);
  }
});

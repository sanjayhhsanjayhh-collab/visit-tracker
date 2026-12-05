import { Router } from 'express';
import { z } from 'zod';
import { resolvePublicOrigin } from '../lib/origin.js';
import { prisma } from '../lib/prisma.js';
import { classifyTraffic } from '../lib/trafficClassifier.js';
import { trackingRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';

export const publicRouter = Router();

const visitorIdSchema = z
  .string()
  .trim()
  .min(8)
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid visitor identifier');

const trackSchema = z.object({
  anonymousVisitorId: visitorIdSchema,
  sessionKey: z.string().trim().min(4).max(64).optional(),
  clientReferrer: z.string().max(1024).optional().nullable(),
});

const identitySchema = z.object({
  slug: z.string().trim().min(4).max(32),
  anonymousVisitorId: visitorIdSchema,
  instagramHandle: z
    .string()
    .trim()
    .transform((v) => v.replace(/^@+/, '').toLowerCase())
    .pipe(
      z
        .string()
        .min(1, 'Instagram username is required')
        .max(30, 'Instagram username cannot exceed 30 characters')
        .regex(
          /^[a-z0-9._]+$/,
          'Instagram username can only contain letters, numbers, periods, and underscores'
        )
    ),
  consentAccepted: z.literal(true, {
    errorMap: () => ({ message: 'Visitor consent is required before saving your handle' }),
  }),
});

const deleteIdentitySchema = z.object({
  slug: z.string().trim().min(4).max(32),
  anonymousVisitorId: visitorIdSchema,
});

const gameScoreSchema = z.object({
  slug: z.string().trim().min(4).max(32),
  visitId: z.string().trim().min(1).max(64).optional(),
  anonymousVisitorId: visitorIdSchema,
  gameStarted: z.boolean().default(true),
  gameScore: z.number().int().min(0).max(1_000_000),
});

// Resolve public link availability without exposing owner details
publicRouter.get('/u/:slug', trackingRateLimiter, async (req, res, next) => {
  try {
    const slug = String(req.params.slug).trim();
    if (!/^[a-zA-Z0-9]{4,32}$/.test(slug)) {
      res.status(404).json({ exists: false, enabled: false });
      return;
    }

    const link = await prisma.trackingLink.findUnique({
      where: { slug },
      select: { slug: true, enabled: true },
    });

    if (!link) {
      res.status(404).json({ exists: false, enabled: false });
      return;
    }

    res.json({
      exists: true,
      enabled: link.enabled,
      slug: link.slug,
    });
  } catch (err) {
    next(err);
  }
});

// Record privacy-conscious visit event
publicRouter.post(
  '/track/:slug',
  trackingRateLimiter,
  validateBody(trackSchema),
  async (req, res, next) => {
    try {
      const slug = String(req.params.slug).trim();
      const { anonymousVisitorId, sessionKey, clientReferrer } = req.body as z.infer<
        typeof trackSchema
      >;

      const link = await prisma.trackingLink.findUnique({
        where: { slug },
        select: { id: true, slug: true, enabled: true },
      });

      if (!link) {
        res.status(404).json({ error: 'Tracking link not found' });
        return;
      }

      if (!link.enabled) {
        res.status(403).json({
          error: 'This bio link is currently disabled by its owner.',
          disabled: true,
        });
        return;
      }

      const classification = classifyTraffic({
        userAgent: req.get('user-agent'),
        httpReferer: req.get('referer'),
        clientReferrer,
        appHost: resolvePublicOrigin(req),
      });

      // Deduplicate rapid double-fires from the same browser within 30 seconds
      const dedupeCutoff = new Date(Date.now() - 30 * 1000);
      const recentEvent = await prisma.visitEvent.findFirst({
        where: {
          trackingLinkId: link.id,
          anonymousVisitorId,
          visitedAt: { gte: dedupeCutoff },
        },
        orderBy: { visitedAt: 'desc' },
      });

      const existingIdentity = await prisma.visitorIdentity.findUnique({
        where: {
          trackingLinkId_anonymousVisitorId: {
            trackingLinkId: link.id,
            anonymousVisitorId,
          },
        },
        select: {
          submittedInstagramHandle: true,
          verificationStatus: true,
          consentTimestamp: true,
        },
      });

      if (recentEvent) {
        res.json({
          visitId: recentEvent.id,
          deduplicated: true,
          trafficSource: recentEvent.trafficSource,
          existingIdentity,
        });
        return;
      }

      const created = await prisma.visitEvent.create({
        data: {
          trackingLinkId: link.id,
          anonymousVisitorId,
          sessionKey: sessionKey ?? null,
          trafficSource: classification.trafficSource,
          referrerCategory: classification.referrerCategory,
          isBot: classification.isBot,
        },
        select: {
          id: true,
          trafficSource: true,
        },
      });

      res.status(201).json({
        visitId: created.id,
        deduplicated: false,
        trafficSource: created.trafficSource,
        existingIdentity,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Voluntarily submit an Instagram username with explicit consent
publicRouter.post(
  '/visitor/identity',
  trackingRateLimiter,
  validateBody(identitySchema),
  async (req, res, next) => {
    try {
      const { slug, anonymousVisitorId, instagramHandle } = req.body as z.infer<
        typeof identitySchema
      >;

      const link = await prisma.trackingLink.findUnique({
        where: { slug },
        select: { id: true, enabled: true },
      });

      if (!link || !link.enabled) {
        res.status(404).json({ error: 'Active tracking link not found' });
        return;
      }

      const now = new Date();
      const identity = await prisma.visitorIdentity.upsert({
        where: {
          trackingLinkId_anonymousVisitorId: {
            trackingLinkId: link.id,
            anonymousVisitorId,
          },
        },
        update: {
          submittedInstagramHandle: instagramHandle,
          verificationStatus: 'USER_PROVIDED',
          consentTimestamp: now,
        },
        create: {
          trackingLinkId: link.id,
          anonymousVisitorId,
          submittedInstagramHandle: instagramHandle,
          verificationStatus: 'USER_PROVIDED',
          consentTimestamp: now,
        },
        select: {
          submittedInstagramHandle: true,
          verificationStatus: true,
          consentTimestamp: true,
        },
      });

      res.json({
        ok: true,
        identity,
        notice:
          'Saved as a user-provided handle. Handles are self-reported and not automatically verified by Instagram.',
      });
    } catch (err) {
      next(err);
    }
  }
);

publicRouter.delete(
  '/visitor/identity',
  trackingRateLimiter,
  validateBody(deleteIdentitySchema),
  async (req, res, next) => {
    try {
      const { slug, anonymousVisitorId } = req.body as z.infer<typeof deleteIdentitySchema>;
      const link = await prisma.trackingLink.findUnique({
        where: { slug },
        select: { id: true },
      });

      if (!link) {
        res.json({ ok: true });
        return;
      }

      await prisma.visitorIdentity
        .delete({
          where: {
            trackingLinkId_anonymousVisitorId: {
              trackingLinkId: link.id,
              anonymousVisitorId,
            },
          },
        })
        .catch(() => {});

      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// Record Snake & Ball game start & high score for the current visit
publicRouter.post(
  '/game/score',
  trackingRateLimiter,
  validateBody(gameScoreSchema),
  async (req, res, next) => {
    try {
      const { slug, visitId, anonymousVisitorId, gameStarted, gameScore } = req.body as z.infer<
        typeof gameScoreSchema
      >;

      const link = await prisma.trackingLink.findUnique({
        where: { slug },
        select: { id: true, enabled: true },
      });

      if (!link || !link.enabled) {
        res.status(404).json({ error: 'Active tracking link not found' });
        return;
      }

      let targetEvent = visitId
        ? await prisma.visitEvent.findFirst({
            where: {
              id: visitId,
              trackingLinkId: link.id,
              anonymousVisitorId,
            },
          })
        : null;

      if (!targetEvent) {
        targetEvent = await prisma.visitEvent.findFirst({
          where: {
            trackingLinkId: link.id,
            anonymousVisitorId,
          },
          orderBy: { visitedAt: 'desc' },
        });
      }

      if (!targetEvent) {
        res.status(404).json({ error: 'No matching visit event found for score update' });
        return;
      }

      const updated = await prisma.visitEvent.update({
        where: { id: targetEvent.id },
        data: {
          gameStarted: targetEvent.gameStarted || gameStarted,
          gameScore: Math.max(targetEvent.gameScore, gameScore),
        },
        select: {
          id: true,
          gameStarted: true,
          gameScore: true,
        },
      });

      res.json({ ok: true, visit: updated });
    } catch (err) {
      next(err);
    }
  }
);

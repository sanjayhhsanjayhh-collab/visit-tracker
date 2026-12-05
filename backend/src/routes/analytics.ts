import { TrafficSource } from '@prisma/client';
import { Request, Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { requireCsrf } from '../middleware/csrf.js';

export const analyticsRouter = Router();

const INSTAGRAM_SOURCES: TrafficSource[] = [
  TrafficSource.INSTAGRAM_IN_APP,
  TrafficSource.INSTAGRAM_REFERRAL,
];

async function resolveOwnedLinkIds(
  userId: string,
  requestedLinkId?: string
): Promise<string[] | null> {
  const userLinks = await prisma.trackingLink.findMany({
    where: { userId },
    select: { id: true },
  });

  const ownedIds = userLinks.map((l) => l.id);
  if (requestedLinkId) {
    if (!ownedIds.includes(requestedLinkId)) {
      return null;
    }
    return [requestedLinkId];
  }
  return ownedIds;
}

function parseDays(req: Request, defaultDays = 30): number {
  const raw = Number(req.query.days);
  if (!Number.isFinite(raw) || raw < 1) return defaultDays;
  return Math.min(Math.floor(raw), 365);
}

function parseInstagramOnly(req: Request, fallback: boolean): boolean {
  if (req.query.instagramOnly === 'true') return true;
  if (req.query.instagramOnly === 'false') return false;
  return fallback;
}

analyticsRouter.get('/overview', requireAuth, async (req, res, next) => {
  try {
    const linkIdParam = typeof req.query.linkId === 'string' ? req.query.linkId : undefined;
    const linkIds = await resolveOwnedLinkIds(req.user!.id, linkIdParam);

    if (linkIds === null) {
      res.status(404).json({ error: 'Tracking link not found' });
      return;
    }

    const days = parseDays(req, 30);
    const instagramOnly = parseInstagramOnly(req, req.user!.instagramFilterOnly);
    const sinceDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    if (linkIds.length === 0) {
      res.json({
        days,
        instagramOnly,
        estimatedInstagramDisclaimer:
          'Instagram-source classification uses best-effort referrer and user-agent signals and cannot guarantee origin.',
        metrics: {
          totalClicks: 0,
          approximateUniqueVisitors: 0,
          returningVisitors: 0,
          estimatedInstagramVisits: 0,
          anonymousVisits: 0,
          submittedHandlesCount: 0,
          verifiedHandlesCount: 0,
          gameStarts: 0,
          topGameScore: 0,
          filteredBotRequests: 0,
        },
        sourceBreakdown: [],
      });
      return;
    }

    const baseWhere = {
      trackingLinkId: { in: linkIds },
      visitedAt: { gte: sinceDate },
    };

    const filteredEventsWhere = {
      ...baseWhere,
      isBot: false,
      ...(instagramOnly ? { trafficSource: { in: INSTAGRAM_SOURCES } } : {}),
    };

    const [events, identities, filteredBotRequests, allNonBotEventsForSourceBreakdown] =
      await Promise.all([
        prisma.visitEvent.findMany({
          where: filteredEventsWhere,
          select: {
            trackingLinkId: true,
            anonymousVisitorId: true,
            trafficSource: true,
            gameStarted: true,
            gameScore: true,
          },
        }),
        prisma.visitorIdentity.findMany({
          where: { trackingLinkId: { in: linkIds } },
          select: {
            trackingLinkId: true,
            anonymousVisitorId: true,
            verificationStatus: true,
          },
        }),
        prisma.visitEvent.count({
          where: { ...baseWhere, isBot: true },
        }),
        prisma.visitEvent.groupBy({
          by: ['trafficSource'],
          where: { ...baseWhere, isBot: false },
          _count: { _all: true },
        }),
      ]);

    const identityKeys = new Set(
      identities.map((id) => `${id.trackingLinkId}:${id.anonymousVisitorId}`)
    );

    const visitorCounts = new Map<string, number>();
    let estimatedInstagramVisits = 0;
    let anonymousVisits = 0;
    let gameStarts = 0;
    let topGameScore = 0;

    for (const ev of events) {
      const key = `${ev.trackingLinkId}:${ev.anonymousVisitorId}`;
      visitorCounts.set(key, (visitorCounts.get(key) ?? 0) + 1);

      if (
        ev.trafficSource === TrafficSource.INSTAGRAM_IN_APP ||
        ev.trafficSource === TrafficSource.INSTAGRAM_REFERRAL
      ) {
        estimatedInstagramVisits++;
      }

      if (!identityKeys.has(key)) {
        anonymousVisits++;
      }

      if (ev.gameStarted) gameStarts++;
      if (ev.gameScore > topGameScore) topGameScore = ev.gameScore;
    }

    let returningVisitors = 0;
    for (const count of visitorCounts.values()) {
      if (count >= 2) returningVisitors++;
    }

    const verifiedHandlesCount = identities.filter(
      (i) => i.verificationStatus === 'VERIFIED'
    ).length;

    const sourceBreakdown = allNonBotEventsForSourceBreakdown.map((row) => ({
      source: row.trafficSource,
      count: row._count._all,
    }));

    res.json({
      days,
      instagramOnly,
      estimatedInstagramDisclaimer:
        'Instagram-source classification uses best-effort referrer and user-agent signals and cannot guarantee origin.',
      metrics: {
        totalClicks: events.length,
        approximateUniqueVisitors: visitorCounts.size,
        returningVisitors,
        estimatedInstagramVisits,
        anonymousVisits,
        submittedHandlesCount: identities.length,
        verifiedHandlesCount,
        gameStarts,
        topGameScore,
        filteredBotRequests,
      },
      sourceBreakdown,
    });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/visitors', requireAuth, async (req, res, next) => {
  try {
    const linkIdParam = typeof req.query.linkId === 'string' ? req.query.linkId : undefined;
    const linkIds = await resolveOwnedLinkIds(req.user!.id, linkIdParam);

    if (linkIds === null) {
      res.status(404).json({ error: 'Tracking link not found' });
      return;
    }

    if (linkIds.length === 0) {
      res.json({ visitors: [], total: 0 });
      return;
    }

    const instagramOnly = parseInstagramOnly(req, req.user!.instagramFilterOnly);
    const search =
      typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    const [events, identities] = await Promise.all([
      prisma.visitEvent.findMany({
        where: {
          trackingLinkId: { in: linkIds },
          isBot: false,
          ...(instagramOnly ? { trafficSource: { in: INSTAGRAM_SOURCES } } : {}),
        },
        orderBy: { visitedAt: 'asc' },
        select: {
          trackingLinkId: true,
          anonymousVisitorId: true,
          trafficSource: true,
          referrerCategory: true,
          visitedAt: true,
          gameStarted: true,
          gameScore: true,
        },
      }),
      prisma.visitorIdentity.findMany({
        where: { trackingLinkId: { in: linkIds } },
      }),
    ]);

    const identityMap = new Map(
      identities.map((id) => [`${id.trackingLinkId}:${id.anonymousVisitorId}`, id])
    );

    const grouped = new Map<
      string,
      {
        visitorId: string;
        visitorIdentifier: string;
        trackingLinkId: string;
        instagramUsername: string | null;
        verificationStatus: 'USER_PROVIDED' | 'VERIFIED' | null;
        consentTimestamp: Date | null;
        totalVisits: number;
        firstVisit: Date;
        lastVisit: Date;
        trafficSource: TrafficSource;
        referrerCategory: string;
        highestScore: number;
        gamesPlayed: number;
      }
    >();

    for (const ev of events) {
      const key = `${ev.trackingLinkId}:${ev.anonymousVisitorId}`;
      const identity = identityMap.get(key);
      const existing = grouped.get(key);

      if (!existing) {
        grouped.set(key, {
          visitorId: ev.anonymousVisitorId,
          visitorIdentifier: `vis_${ev.anonymousVisitorId.slice(0, 8)}`,
          trackingLinkId: ev.trackingLinkId,
          instagramUsername: identity?.submittedInstagramHandle ?? null,
          verificationStatus: identity?.verificationStatus ?? null,
          consentTimestamp: identity?.consentTimestamp ?? null,
          totalVisits: 1,
          firstVisit: ev.visitedAt,
          lastVisit: ev.visitedAt,
          trafficSource: ev.trafficSource,
          referrerCategory: ev.referrerCategory,
          highestScore: ev.gameScore,
          gamesPlayed: ev.gameStarted ? 1 : 0,
        });
      } else {
        existing.totalVisits += 1;
        if (ev.visitedAt < existing.firstVisit) existing.firstVisit = ev.visitedAt;
        if (ev.visitedAt >= existing.lastVisit) {
          existing.lastVisit = ev.visitedAt;
          existing.trafficSource = ev.trafficSource;
          existing.referrerCategory = ev.referrerCategory;
        }
        if (ev.gameScore > existing.highestScore) {
          existing.highestScore = ev.gameScore;
        }
        if (ev.gameStarted) {
          existing.gamesPlayed += 1;
        }
      }
    }

    let visitors = Array.from(grouped.values()).sort(
      (a, b) => b.lastVisit.getTime() - a.lastVisit.getTime()
    );

    if (search) {
      visitors = visitors.filter(
        (v) =>
          v.visitorIdentifier.toLowerCase().includes(search) ||
          (v.instagramUsername && v.instagramUsername.toLowerCase().includes(search)) ||
          v.trafficSource.toLowerCase().includes(search)
      );
    }

    res.json({
      visitors,
      total: visitors.length,
      instagramOnly,
    });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/timeline', requireAuth, async (req, res, next) => {
  try {
    const linkIdParam = typeof req.query.linkId === 'string' ? req.query.linkId : undefined;
    const linkIds = await resolveOwnedLinkIds(req.user!.id, linkIdParam);

    if (linkIds === null) {
      res.status(404).json({ error: 'Tracking link not found' });
      return;
    }

    const days = parseDays(req, 14);
    const granularity = req.query.granularity === 'weekly' ? 'weekly' : 'daily';
    const instagramOnly = parseInstagramOnly(req, req.user!.instagramFilterOnly);
    const sinceDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    if (linkIds.length === 0) {
      res.json({
        days,
        granularity,
        instagramOnly,
        series: [],
        sourceBreakdown: [],
        gameMetrics: {
          totalGamesStarted: 0,
          averageScore: 0,
          highScore: 0,
          engagementRate: 0,
        },
      });
      return;
    }

    const events = await prisma.visitEvent.findMany({
      where: {
        trackingLinkId: { in: linkIds },
        isBot: false,
        visitedAt: { gte: sinceDate },
        ...(instagramOnly ? { trafficSource: { in: INSTAGRAM_SOURCES } } : {}),
      },
      orderBy: { visitedAt: 'asc' },
      select: {
        trackingLinkId: true,
        anonymousVisitorId: true,
        trafficSource: true,
        visitedAt: true,
        gameStarted: true,
        gameScore: true,
      },
    });

    const getBucketKey = (d: Date): string => {
      const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
      if (granularity === 'weekly') {
        const day = utc.getUTCDay();
        const diff = (day === 0 ? -6 : 1) - day;
        utc.setUTCDate(utc.getUTCDate() + diff);
      }
      return utc.toISOString().slice(0, 10);
    };

    const buckets = new Map<
      string,
      {
        date: string;
        totalClicks: number;
        visitors: Set<string>;
        returningVisitors: Set<string>;
        estimatedInstagramVisits: number;
        gameStarts: number;
      }
    >();

    // Seed continuous buckets for daily granularity so charts look clean
    if (granularity === 'daily') {
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
        const key = getBucketKey(d);
        if (!buckets.has(key)) {
          buckets.set(key, {
            date: key,
            totalClicks: 0,
            visitors: new Set(),
            returningVisitors: new Set(),
            estimatedInstagramVisits: 0,
            gameStarts: 0,
          });
        }
      }
    }

    const seenPreviously = new Set<string>();
    const sourceMap = new Map<TrafficSource, number>();
    let totalGamesStarted = 0;
    let totalScoreSum = 0;
    let highScore = 0;

    for (const ev of events) {
      const bucketKey = getBucketKey(ev.visitedAt);
      if (!buckets.has(bucketKey)) {
        buckets.set(bucketKey, {
          date: bucketKey,
          totalClicks: 0,
          visitors: new Set(),
          returningVisitors: new Set(),
          estimatedInstagramVisits: 0,
          gameStarts: 0,
        });
      }

      const bucket = buckets.get(bucketKey)!;
      const visitorKey = `${ev.trackingLinkId}:${ev.anonymousVisitorId}`;

      bucket.totalClicks++;
      bucket.visitors.add(visitorKey);
      if (seenPreviously.has(visitorKey)) {
        bucket.returningVisitors.add(visitorKey);
      }
      seenPreviously.add(visitorKey);

      if (
        ev.trafficSource === TrafficSource.INSTAGRAM_IN_APP ||
        ev.trafficSource === TrafficSource.INSTAGRAM_REFERRAL
      ) {
        bucket.estimatedInstagramVisits++;
      }

      if (ev.gameStarted) {
        bucket.gameStarts++;
        totalGamesStarted++;
        totalScoreSum += ev.gameScore;
      }
      if (ev.gameScore > highScore) highScore = ev.gameScore;

      sourceMap.set(ev.trafficSource, (sourceMap.get(ev.trafficSource) ?? 0) + 1);
    }

    const series = Array.from(buckets.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((b) => ({
        date: b.date,
        totalClicks: b.totalClicks,
        uniqueVisitors: b.visitors.size,
        returningVisitors: b.returningVisitors.size,
        estimatedInstagramVisits: b.estimatedInstagramVisits,
        gameStarts: b.gameStarts,
      }));

    const sourceBreakdown = Array.from(sourceMap.entries()).map(([source, count]) => ({
      source,
      count,
    }));

    res.json({
      days,
      granularity,
      instagramOnly,
      series,
      sourceBreakdown,
      gameMetrics: {
        totalGamesStarted,
        averageScore:
          totalGamesStarted > 0 ? Math.round((totalScoreSum / totalGamesStarted) * 10) / 10 : 0,
        highScore,
        engagementRate:
          events.length > 0 ? Math.round((totalGamesStarted / events.length) * 1000) / 10 : 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.delete('/data', requireCsrf, requireAuth, async (req, res, next) => {
  try {
    const olderThanDaysRaw = req.query.olderThanDays;
    const links = await prisma.trackingLink.findMany({
      where: { userId: req.user!.id },
      select: { id: true },
    });
    const linkIds = links.map((l) => l.id);

    if (linkIds.length === 0) {
      res.json({ ok: true, deletedEvents: 0, deletedIdentities: 0 });
      return;
    }

    if (olderThanDaysRaw !== undefined) {
      const olderThanDays = Number(olderThanDaysRaw);
      if (!Number.isFinite(olderThanDays) || olderThanDays < 1) {
        res.status(400).json({ error: 'olderThanDays must be a positive number' });
        return;
      }
      const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);
      const deletedEvents = await prisma.visitEvent.deleteMany({
        where: {
          trackingLinkId: { in: linkIds },
          visitedAt: { lt: cutoff },
        },
      });
      res.json({
        ok: true,
        deletedEvents: deletedEvents.count,
        deletedIdentities: 0,
      });
      return;
    }

    const [deletedEvents, deletedIdentities] = await prisma.$transaction([
      prisma.visitEvent.deleteMany({
        where: { trackingLinkId: { in: linkIds } },
      }),
      prisma.visitorIdentity.deleteMany({
        where: { trackingLinkId: { in: linkIds } },
      }),
    ]);

    res.json({
      ok: true,
      deletedEvents: deletedEvents.count,
      deletedIdentities: deletedIdentities.count,
    });
  } catch (err) {
    next(err);
  }
});

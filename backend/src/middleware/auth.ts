import { CookieOptions, NextFunction, Request, Response } from 'express';
import { hashToken } from '../lib/crypto.js';
import { prisma } from '../lib/prisma.js';

export const SESSION_COOKIE_NAME = 'instatrace_session';

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  return req.secure || forwardedProto === 'https';
}

function isCrossOriginRequest(req: Request): boolean {
  const origin = req.get('origin');
  const host = req.get('x-forwarded-host')?.split(',')[0]?.trim() || req.get('host');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host.toLowerCase() !== host.toLowerCase();
  } catch {
    return false;
  }
}

export function getSessionCookieOptions(req: Request, maxAgeMs?: number): CookieOptions {
  const https = isHttpsRequest(req);
  const crossSite = https && isCrossOriginRequest(req);
  return {
    httpOnly: true,
    secure: https,
    sameSite: crossSite ? 'none' : 'lax',
    path: '/',
    ...(maxAgeMs !== undefined ? { maxAge: maxAgeMs } : {}),
  };
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (!rawToken || typeof rawToken !== 'string') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const tokenHash = hashToken(rawToken);
    const session = await prisma.session.findUnique({
      where: { sessionTokenHash: tokenHash },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            retentionDays: true,
            instagramFilterOnly: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    if (!session) {
      res.clearCookie(SESSION_COOKIE_NAME, getSessionCookieOptions(req));
      res.status(401).json({ error: 'Invalid or expired session' });
      return;
    }

    if (session.expiresAt <= new Date()) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
      res.clearCookie(SESSION_COOKIE_NAME, getSessionCookieOptions(req));
      res.status(401).json({ error: 'Session expired. Please log in again.' });
      return;
    }

    req.user = session.user;
    req.sessionId = session.id;
    next();
  } catch (err) {
    next(err);
  }
}

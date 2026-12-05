import { CookieOptions, NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { hashToken } from '../lib/crypto.js';
import { prisma } from '../lib/prisma.js';

export const SESSION_COOKIE_NAME = 'instatrace_session';

export function getSessionCookieOptions(maxAgeMs?: number): CookieOptions {
  const isProd = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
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
      res.clearCookie(SESSION_COOKIE_NAME, getSessionCookieOptions());
      res.status(401).json({ error: 'Invalid or expired session' });
      return;
    }

    if (session.expiresAt <= new Date()) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
      res.clearCookie(SESSION_COOKIE_NAME, getSessionCookieOptions());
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

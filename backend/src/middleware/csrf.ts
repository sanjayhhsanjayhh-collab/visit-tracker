import crypto from 'node:crypto';
import { CookieOptions, NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { safeEqual, signHmac } from '../lib/crypto.js';

export const CSRF_COOKIE_NAME = 'instatrace_csrf_secret';
export const CSRF_HEADER_NAME = 'x-csrf-token';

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

function getCsrfCookieOptions(req: Request): CookieOptions {
  const https = isHttpsRequest(req);
  const crossSite = https && isCrossOriginRequest(req);
  return {
    httpOnly: true,
    secure: https,
    sameSite: crossSite ? 'none' : 'lax',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000,
  };
}

export function issueCsrfToken(req: Request, res: Response): string {
  let nonce = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
  if (!nonce || typeof nonce !== 'string' || nonce.length < 16) {
    nonce = crypto.randomBytes(24).toString('base64url');
    res.cookie(CSRF_COOKIE_NAME, nonce, getCsrfCookieOptions(req));
  }
  const sig = signHmac(nonce, env.CSRF_SECRET);
  return `${nonce}.${sig}`;
}

export function requireCsrf(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  const cookieNonce = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
  const headerToken = req.get(CSRF_HEADER_NAME);

  if (!cookieNonce || !headerToken) {
    res.status(403).json({ error: 'Missing CSRF token' });
    return;
  }

  const parts = headerToken.split('.');
  if (parts.length !== 2) {
    res.status(403).json({ error: 'Malformed CSRF token' });
    return;
  }

  const [tokenNonce, tokenSig] = parts;
  const expectedSig = signHmac(cookieNonce, env.CSRF_SECRET);

  if (!safeEqual(tokenNonce, cookieNonce) || !safeEqual(tokenSig, expectedSig)) {
    res.status(403).json({ error: 'Invalid CSRF token' });
    return;
  }

  next();
}

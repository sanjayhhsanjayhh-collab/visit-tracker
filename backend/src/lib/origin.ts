import { Request } from 'express';
import { env } from '../config/env.js';

/**
 * Resolves the public application origin.
 * Precedence:
 * 1. Explicit PUBLIC_APP_URL env var (if set)
 * 2. Incoming request forwarded/host headers (Vercel unified domain or vercel dev)
 * 3. Vercel system host env vars
 * 4. Local Vite dev fallback
 */
export function resolvePublicOrigin(req?: Request): string {
  if (env.PUBLIC_APP_URL) {
    return env.PUBLIC_APP_URL.replace(/\/+$/, '');
  }

  if (req) {
    const forwardedHost = req.get('x-forwarded-host')?.split(',')[0]?.trim();
    const host = forwardedHost || req.get('host');
    if (host) {
      const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
      const proto = forwardedProto || req.protocol || (host.startsWith('localhost') ? 'http' : 'https');
      return `${proto}://${host}`;
    }
  }

  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (vercelHost) {
    return `https://${vercelHost.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  }

  return 'http://localhost:5173';
}

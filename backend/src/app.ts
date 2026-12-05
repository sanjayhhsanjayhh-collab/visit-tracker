import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';
import { apiRateLimiter } from './middleware/rateLimit.js';
import { analyticsRouter } from './routes/analytics.js';
import { authRouter } from './routes/auth.js';
import { linksRouter } from './routes/links.js';
import { publicRouter } from './routes/public.js';
import { settingsRouter } from './routes/settings.js';

function buildAllowedOrigins(req: Request): Set<string> {
  const allowed = new Set<string>(['http://localhost:5173', 'http://localhost:3000']);

  if (env.FRONTEND_URL) {
    for (const origin of env.FRONTEND_URL.split(',')) {
      const trimmed = origin.trim().replace(/\/+$/, '');
      if (trimmed) allowed.add(trimmed);
    }
  }

  if (env.PUBLIC_APP_URL) {
    allowed.add(env.PUBLIC_APP_URL.replace(/\/+$/, ''));
  }

  const vercelHost = process.env.VERCEL_URL;
  if (vercelHost) {
    allowed.add(`https://${vercelHost.replace(/^https?:\/\//, '')}`);
  }

  const vercelProdHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercelProdHost) {
    allowed.add(`https://${vercelProdHost.replace(/^https?:\/\//, '')}`);
  }

  // Allow same-origin requests on unified Vercel domain / vercel dev
  const forwardedHost = req.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || req.get('host');
  if (host) {
    const proto = req.get('x-forwarded-proto')?.split(',')[0]?.trim() || req.protocol || 'https';
    allowed.add(`${proto}://${host}`);
    allowed.add(`http://${host}`);
    allowed.add(`https://${host}`);
  }

  return allowed;
}

export function createApp() {
  const app = express();

  if (env.TRUST_PROXY) {
    app.set('trust proxy', 1);
  }

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors((req, callback) => {
      const origin = req.header('Origin');
      if (!origin) {
        callback(null, { origin: true, credentials: true });
        return;
      }

      const normalizedOrigin = origin.replace(/\/+$/, '');
      const allowed = buildAllowedOrigins(req as Request);
      if (allowed.has(normalizedOrigin)) {
        callback(null, {
          origin: true,
          credentials: true,
          methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
        });
        return;
      }

      callback(new Error('Not allowed by CORS'));
    })
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser(env.COOKIE_SECRET));

  app.use('/api', apiRateLimiter);

  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ok', database: 'connected', timestamp: new Date().toISOString() });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'disconnected' });
    }
  });

  app.use('/api/auth', authRouter);
  app.use('/api/links', linksRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api', publicRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err.message === 'Not allowed by CORS') {
      res.status(403).json({ error: 'CORS origin not permitted' });
      return;
    }
    if (env.NODE_ENV !== 'production') {
      console.error('Unhandled error:', err);
    }
    res.status(500).json({
      error:
        env.NODE_ENV === 'production'
          ? 'An unexpected server error occurred'
          : err.message || 'Internal server error',
    });
  });

  return app;
}

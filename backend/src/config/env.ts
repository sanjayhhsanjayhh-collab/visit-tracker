import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const optionalUrl = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
  z.string().url().optional()
);

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  FRONTEND_URL: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== '' ? v.trim() : undefined)),
  PUBLIC_APP_URL: optionalUrl,
  TRUST_PROXY: z
    .string()
    .optional()
    .transform((v) => {
      if (v === 'true' || v === '1') return true;
      if (v === 'false' || v === '0') return false;
      return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
    }),
  COOKIE_SECRET: z.string().min(16).optional(),
  CSRF_SECRET: z.string().min(16).optional(),
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(168),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://postgres:postgres@localhost:5432/instatrace?schema=public'),
  RATE_LIMIT_AUTH_MAX: z.coerce.number().int().positive().default(20),
  RATE_LIMIT_TRACK_MAX: z.coerce.number().int().positive().default(120),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

function deriveFallbackSecret(purpose: string): string {
  const seed =
    process.env.VERCEL_PROJECT_ID ||
    process.env.DATABASE_URL ||
    'local-dev-instatrace-seed';
  return crypto.createHmac('sha256', seed).update(`instatrace:${purpose}`).digest('hex');
}

const cookieSecret = parsed.data.COOKIE_SECRET ?? deriveFallbackSecret('cookie');
const csrfSecret = parsed.data.CSRF_SECRET ?? deriveFallbackSecret('csrf');

if (
  parsed.data.NODE_ENV === 'production' &&
  (!parsed.data.COOKIE_SECRET || !parsed.data.CSRF_SECRET)
) {
  console.warn(
    'WARNING: COOKIE_SECRET / CSRF_SECRET not explicitly set in production. Derived fallback secrets from deployment environment; set explicit 32+ char secrets in production.'
  );
}

export const env = {
  ...parsed.data,
  COOKIE_SECRET: cookieSecret,
  CSRF_SECRET: csrfSecret,
};

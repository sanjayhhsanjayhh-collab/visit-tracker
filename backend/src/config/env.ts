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
      return process.env.VERCEL === '1';
    }),
  COOKIE_SECRET: z
    .string()
    .min(16)
    .default('dev-cookie-secret-change-in-production-32chars'),
  CSRF_SECRET: z
    .string()
    .min(16)
    .default('dev-csrf-secret-change-in-production-32chars'),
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

if (
  parsed.data.NODE_ENV === 'production' &&
  (parsed.data.COOKIE_SECRET.startsWith('dev-') || parsed.data.CSRF_SECRET.startsWith('dev-'))
) {
  console.error('FATAL: Default dev secrets must not be used in production.');
  process.exit(1);
}

export const env = parsed.data;

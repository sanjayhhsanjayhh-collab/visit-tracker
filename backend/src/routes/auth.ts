import { Router, Request } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import {
  generateRecoveryCodes,
  generateSessionToken,
  generateTrackingSlug,
  hashPassword,
  hashToken,
  normalizeRecoveryCode,
  verifyPassword,
} from '../lib/crypto.js';
import { resolvePublicOrigin } from '../lib/origin.js';
import { prisma } from '../lib/prisma.js';
import {
  getSessionCookieOptions,
  requireAuth,
  SESSION_COOKIE_NAME,
} from '../middleware/auth.js';
import { issueCsrfToken, requireCsrf } from '../middleware/csrf.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';

export const authRouter = Router();

// Precomputed dummy Argon2id hash to equalize login timing when username does not exist
const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,t=3,p=1$c29tZXNhbHRmb3J0aW1pbmc$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Username must be at least 3 characters')
  .max(24, 'Username must be at most 24 characters')
  .regex(
    /^[a-zA-Z0-9_]+$/,
    'Username may only contain letters, numbers, and underscores'
  )
  .transform((val) => val.toLowerCase());

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Za-z]/, 'Password must include at least one letter')
  .regex(/[0-9]/, 'Password must include at least one number');

const registerSchema = z
  .object({
    username: usernameSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required').transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Password is required'),
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordSchema,
    confirmNewPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'New passwords do not match',
    path: ['confirmNewPassword'],
  });

const recoverSchema = z
  .object({
    username: usernameSchema,
    recoveryCode: z.string().trim().min(6, 'Recovery code is required'),
    newPassword: passwordSchema,
    confirmNewPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'Passwords do not match',
    path: ['confirmNewPassword'],
  });

const regenerateCodesSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
});

function buildPublicUrl(slug: string, req: Request): string {
  const base = resolvePublicOrigin(req);
  return `${base}/u/${slug}`;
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

authRouter.get('/csrf', (req, res) => {
  const csrfToken = issueCsrfToken(req, res);
  res.json({ csrfToken });
});

authRouter.post(
  '/register',
  authRateLimiter,
  requireCsrf,
  validateBody(registerSchema),
  async (req, res, next) => {
    try {
      const { username, password } = req.body as z.infer<typeof registerSchema>;

      const existingUser = await prisma.user.findUnique({
        where: { username },
        select: { id: true },
      });

      if (existingUser) {
        res.status(409).json({ error: 'Username is already taken' });
        return;
      }

      const passwordHash = await hashPassword(password);
      const plainRecoveryCodes = generateRecoveryCodes(8);
      const hashedRecoveryCodes = await Promise.all(
        plainRecoveryCodes.map((code) => hashPassword(normalizeRecoveryCode(code)))
      );
      const slug = await createUniqueSlug();

      const sessionToken = generateSessionToken();
      const sessionTokenHash = hashToken(sessionToken);
      const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);

      const created = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            username,
            passwordHash,
          },
          select: {
            id: true,
            username: true,
            retentionDays: true,
            instagramFilterOnly: true,
            createdAt: true,
            updatedAt: true,
          },
        });

        const trackingLink = await tx.trackingLink.create({
          data: {
            userId: user.id,
            slug,
            label: 'Instagram Bio',
            enabled: true,
          },
        });

        await tx.recoveryCode.createMany({
          data: hashedRecoveryCodes.map((codeHash) => ({
            userId: user.id,
            codeHash,
          })),
        });

        await tx.session.create({
          data: {
            userId: user.id,
            sessionTokenHash,
            expiresAt,
          },
        });

        return { user, trackingLink };
      });

      res.cookie(
        SESSION_COOKIE_NAME,
        sessionToken,
        getSessionCookieOptions(env.SESSION_TTL_HOURS * 60 * 60 * 1000)
      );
      const csrfToken = issueCsrfToken(req, res);

      res.status(201).json({
        user: created.user,
        trackingLink: {
          ...created.trackingLink,
          url: buildPublicUrl(created.trackingLink.slug, req),
        },
        recoveryCodes: plainRecoveryCodes,
        csrfToken,
      });
    } catch (err: unknown) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code: string }).code === 'P2002'
      ) {
        res.status(409).json({ error: 'Username is already taken' });
        return;
      }
      next(err);
    }
  }
);

authRouter.post(
  '/login',
  authRateLimiter,
  requireCsrf,
  validateBody(loginSchema),
  async (req, res, next) => {
    try {
      const { username, password } = req.body as z.infer<typeof loginSchema>;

      const user = await prisma.user.findUnique({
        where: { username },
      });

      if (!user) {
        await verifyPassword(DUMMY_PASSWORD_HASH, password);
        res.status(401).json({ error: 'Invalid username or password' });
        return;
      }

      const valid = await verifyPassword(user.passwordHash, password);
      if (!valid) {
        res.status(401).json({ error: 'Invalid username or password' });
        return;
      }

      const sessionToken = generateSessionToken();
      const sessionTokenHash = hashToken(sessionToken);
      const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);

      await prisma.session.create({
        data: {
          userId: user.id,
          sessionTokenHash,
          expiresAt,
        },
      });

      // Prune expired sessions for this user opportunistically
      await prisma.session.deleteMany({
        where: {
          userId: user.id,
          expiresAt: { lte: new Date() },
        },
      });

      res.cookie(
        SESSION_COOKIE_NAME,
        sessionToken,
        getSessionCookieOptions(env.SESSION_TTL_HOURS * 60 * 60 * 1000)
      );
      const csrfToken = issueCsrfToken(req, res);

      res.json({
        user: {
          id: user.id,
          username: user.username,
          retentionDays: user.retentionDays,
          instagramFilterOnly: user.instagramFilterOnly,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        },
        csrfToken,
      });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post('/logout', requireCsrf, requireAuth, async (req, res, next) => {
  try {
    if (req.sessionId) {
      await prisma.session.delete({ where: { id: req.sessionId } }).catch(() => {});
    }
    res.clearCookie(SESSION_COOKIE_NAME, getSessionCookieOptions());
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const unusedRecoveryCodes = await prisma.recoveryCode.count({
      where: { userId: req.user!.id, usedAt: null },
    });
    const csrfToken = issueCsrfToken(req, res);
    res.json({
      user: req.user,
      unusedRecoveryCodes,
      csrfToken,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post(
  '/password',
  authRateLimiter,
  requireCsrf,
  requireAuth,
  validateBody(changePasswordSchema),
  async (req, res, next) => {
    try {
      const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>;

      const user = await prisma.user.findUnique({
        where: { id: req.user!.id },
      });

      if (!user || !(await verifyPassword(user.passwordHash, currentPassword))) {
        res.status(401).json({ error: 'Current password is incorrect' });
        return;
      }

      const newHash = await hashPassword(newPassword);

      await prisma.$transaction([
        prisma.user.update({
          where: { id: user.id },
          data: { passwordHash: newHash },
        }),
        prisma.session.deleteMany({
          where: {
            userId: user.id,
            id: { not: req.sessionId },
          },
        }),
      ]);

      res.json({ ok: true, message: 'Password updated successfully' });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/recover',
  authRateLimiter,
  requireCsrf,
  validateBody(recoverSchema),
  async (req, res, next) => {
    try {
      const { username, recoveryCode, newPassword } = req.body as z.infer<typeof recoverSchema>;
      const normalized = normalizeRecoveryCode(recoveryCode);

      const user = await prisma.user.findUnique({
        where: { username },
      });

      if (!user) {
        await verifyPassword(DUMMY_PASSWORD_HASH, normalized);
        res.status(401).json({ error: 'Invalid username or recovery code' });
        return;
      }

      const unusedCodes = await prisma.recoveryCode.findMany({
        where: { userId: user.id, usedAt: null },
      });

      let matchedCodeId: string | null = null;
      for (const candidate of unusedCodes) {
        if (await verifyPassword(candidate.codeHash, normalized)) {
          matchedCodeId = candidate.id;
          break;
        }
      }

      if (!matchedCodeId) {
        res.status(401).json({ error: 'Invalid username or recovery code' });
        return;
      }

      const newHash = await hashPassword(newPassword);
      const sessionToken = generateSessionToken();
      const sessionTokenHash = hashToken(sessionToken);
      const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);

      await prisma.$transaction([
        prisma.recoveryCode.update({
          where: { id: matchedCodeId },
          data: { usedAt: new Date() },
        }),
        prisma.user.update({
          where: { id: user.id },
          data: { passwordHash: newHash },
        }),
        prisma.session.deleteMany({
          where: { userId: user.id },
        }),
        prisma.session.create({
          data: {
            userId: user.id,
            sessionTokenHash,
            expiresAt,
          },
        }),
      ]);

      res.cookie(
        SESSION_COOKIE_NAME,
        sessionToken,
        getSessionCookieOptions(env.SESSION_TTL_HOURS * 60 * 60 * 1000)
      );
      const csrfToken = issueCsrfToken(req, res);

      res.json({
        ok: true,
        user: {
          id: user.id,
          username: user.username,
          retentionDays: user.retentionDays,
          instagramFilterOnly: user.instagramFilterOnly,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        },
        remainingRecoveryCodes: unusedCodes.length - 1,
        csrfToken,
      });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/recovery-codes/regenerate',
  authRateLimiter,
  requireCsrf,
  requireAuth,
  validateBody(regenerateCodesSchema),
  async (req, res, next) => {
    try {
      const { currentPassword } = req.body as z.infer<typeof regenerateCodesSchema>;
      const user = await prisma.user.findUnique({ where: { id: req.user!.id } });

      if (!user || !(await verifyPassword(user.passwordHash, currentPassword))) {
        res.status(401).json({ error: 'Current password is incorrect' });
        return;
      }

      const plainCodes = generateRecoveryCodes(8);
      const hashedCodes = await Promise.all(
        plainCodes.map((code) => hashPassword(normalizeRecoveryCode(code)))
      );

      await prisma.$transaction([
        prisma.recoveryCode.deleteMany({ where: { userId: user.id } }),
        prisma.recoveryCode.createMany({
          data: hashedCodes.map((codeHash) => ({
            userId: user.id,
            codeHash,
          })),
        }),
      ]);

      res.json({ recoveryCodes: plainCodes });
    } catch (err) {
      next(err);
    }
  }
);

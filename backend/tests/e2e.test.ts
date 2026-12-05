import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Ensure test-friendly rate limit only after testing or configure via env
process.env.NODE_ENV = 'test';
process.env.RATE_LIMIT_AUTH_MAX = '15';

import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { classifyTraffic } from '../src/lib/trafficClassifier.js';

const app = createApp();

async function getCsrf(agent: ReturnType<typeof request.agent>): Promise<string> {
  const res = await agent.get('/api/auth/csrf');
  expect(res.status).toBe(200);
  return res.body.csrfToken as string;
}

describe('Traffic Classification Unit Tests', () => {
  it('classifies Instagram in-app browser correctly', () => {
    const res = classifyTraffic({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Instagram 325.0.0.19.95',
      clientReferrer: '',
      appHost: 'http://localhost:5173',
    });
    expect(res.trafficSource).toBe('INSTAGRAM_IN_APP');
    expect(res.isBot).toBe(false);
  });

  it('classifies Instagram referral (l.instagram.com) when UA is standard browser', () => {
    const res = classifyTraffic({
      userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/123.0.0.0 Mobile Safari/537.36',
      clientReferrer: 'https://l.instagram.com/',
      appHost: 'http://localhost:5173',
    });
    expect(res.trafficSource).toBe('INSTAGRAM_REFERRAL');
    expect(res.referrerCategory).toBe('l.instagram.com');
    expect(res.isBot).toBe(false);
  });

  it('classifies pasted link in Chrome without referrer as DIRECT', () => {
    const res = classifyTraffic({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0 Safari/537.36',
      clientReferrer: '',
      httpReferer: '',
      appHost: 'http://localhost:5173',
    });
    expect(res.trafficSource).toBe('DIRECT');
    expect(res.isBot).toBe(false);
  });

  it('classifies external referral domain as OTHER_REFERRAL', () => {
    const res = classifyTraffic({
      userAgent: 'Mozilla/5.0 Chrome/124.0.0.0',
      clientReferrer: 'https://example.org/post',
      appHost: 'http://localhost:5173',
    });
    expect(res.trafficSource).toBe('OTHER_REFERRAL');
    expect(res.referrerCategory).toBe('example.org');
  });

  it('flags link preview crawlers and curl as bots', () => {
    expect(
      classifyTraffic({
        userAgent: 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
      }).isBot
    ).toBe(true);
    expect(classifyTraffic({ userAgent: 'curl/8.4.0' }).isBot).toBe(true);
  });
});

describe('InstaTrace End-to-End Integration Suite', () => {
  const agent1 = request.agent(app);
  const agent2 = request.agent(app);

  let csrf1 = '';
  let csrf2 = '';
  let originalLinkId = '';
  let originalSlug = '';
  let rotatedSlug = '';
  let recoveryCodes1: string[] = [];

  const user1Name = `creator_${Date.now()}`;
  const user2Name = `other_${Date.now()}`;
  const passwordInitial = 'SecurePass123';
  const passwordUpdated = 'NewSecurePass456';

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { username: { in: [user1Name, user2Name] } },
    });
    await prisma.$disconnect();
  });

  it('rejects state-changing auth requests missing CSRF token', async () => {
    const res = await request(app).post('/api/auth/register').send({
      username: user1Name,
      password: passwordInitial,
      confirmPassword: passwordInitial,
    });
    expect(res.status).toBe(403);
  });

  it('registers user 1, hashes password with Argon2id, returns tracking link and recovery codes', async () => {
    csrf1 = await getCsrf(agent1);

    const res = await agent1
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrf1)
      .send({
        username: user1Name,
        password: passwordInitial,
        confirmPassword: passwordInitial,
      });

    expect(res.status).toBe(201);
    expect(res.body.user.username).toBe(user1Name);
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.trackingLink.slug).toMatch(/^[a-z0-9]{8,}$/);
    expect(res.body.trackingLink.enabled).toBe(true);
    expect(res.body.recoveryCodes).toHaveLength(8);

    originalLinkId = res.body.trackingLink.id;
    originalSlug = res.body.trackingLink.slug;
    recoveryCodes1 = res.body.recoveryCodes;
    csrf1 = res.body.csrfToken;

    // Verify HTTP-only cookie was set
    const cookies = res.headers['set-cookie'];
    expect(cookies.some((c: string) => c.includes('instatrace_session=') && c.includes('HttpOnly'))).toBe(
      true
    );

    // Verify password is Argon2id hashed in DB
    const dbUser = await prisma.user.findUnique({ where: { username: user1Name } });
    expect(dbUser?.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(dbUser?.passwordHash).not.toContain(passwordInitial);
  });

  it('rejects duplicate username registration', async () => {
    const freshAgent = request.agent(app);
    const csrf = await getCsrf(freshAgent);
    const res = await freshAgent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrf)
      .send({
        username: user1Name,
        password: passwordInitial,
        confirmPassword: passwordInitial,
      });
    expect(res.status).toBe(409);
  });

  it('logs out and denies unauthenticated access to dashboard endpoints', async () => {
    const logoutRes = await agent1.post('/api/auth/logout').set('X-CSRF-Token', csrf1);
    expect(logoutRes.status).toBe(200);

    const meRes = await agent1.get('/api/auth/me');
    expect(meRes.status).toBe(401);

    const ovRes = await agent1.get('/api/analytics/overview');
    expect(ovRes.status).toBe(401);
  });

  it('logs back in and preserves original tracking link without creating a duplicate', async () => {
    csrf1 = await getCsrf(agent1);
    const loginRes = await agent1
      .post('/api/auth/login')
      .set('X-CSRF-Token', csrf1)
      .send({ username: user1Name, password: passwordInitial });

    expect(loginRes.status).toBe(200);
    csrf1 = loginRes.body.csrfToken;

    const linksRes = await agent1.get('/api/links/me');
    expect(linksRes.status).toBe(200);
    expect(linksRes.body.links).toHaveLength(1);
    expect(linksRes.body.links[0].slug).toBe(originalSlug);
  });

  it('tracks visitor clicks, filters duplicates & bots, updates game scores, and records voluntary IG handle', async () => {
    const statusRes = await request(app).get(`/api/u/${originalSlug}`);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.enabled).toBe(true);

    const visitorA = 'vis_alpha_11111111';
    const visitorB = 'vis_beta_22222222';

    // 1. Visitor A opens from Instagram in-app browser
    const trackA1 = await request(app)
      .post(`/api/track/${originalSlug}`)
      .set('User-Agent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Instagram 320.0.0.1')
      .send({ anonymousVisitorId: visitorA, sessionKey: 'sess_1' });
    expect(trackA1.status).toBe(201);
    expect(trackA1.body.trafficSource).toBe('INSTAGRAM_IN_APP');
    expect(trackA1.body.deduplicated).toBe(false);

    // 2. Duplicate rapid fire within 30s from Visitor A is deduplicated
    const trackADup = await request(app)
      .post(`/api/track/${originalSlug}`)
      .set('User-Agent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Instagram 320.0.0.1')
      .send({ anonymousVisitorId: visitorA, sessionKey: 'sess_1' });
    expect(trackADup.status).toBe(200);
    expect(trackADup.body.deduplicated).toBe(true);

    // 3. Bot request is filtered out of human click counts
    const botTrack = await request(app)
      .post(`/api/track/${originalSlug}`)
      .set('User-Agent', 'facebookexternalhit/1.1')
      .send({ anonymousVisitorId: 'vis_bot_99999999' });
    expect(botTrack.status).toBe(201);

    // 4. Visitor A starts Snake & Ball and scores 40 points
    const scoreRes = await request(app).post('/api/game/score').send({
      slug: originalSlug,
      visitId: trackA1.body.visitId,
      anonymousVisitorId: visitorA,
      gameStarted: true,
      gameScore: 40,
    });
    expect(scoreRes.status).toBe(200);
    expect(scoreRes.body.visit.gameScore).toBe(40);

    // 5. Visitor A attempts handle submission without consent -> rejected
    const badIdentity = await request(app).post('/api/visitor/identity').send({
      slug: originalSlug,
      anonymousVisitorId: visitorA,
      instagramHandle: '@snake_champ',
      consentAccepted: false,
    });
    expect(badIdentity.status).toBe(400);

    // 6. Visitor A submits handle with explicit consent -> saved as USER_PROVIDED
    const goodIdentity = await request(app).post('/api/visitor/identity').send({
      slug: originalSlug,
      anonymousVisitorId: visitorA,
      instagramHandle: '@Snake_Champ',
      consentAccepted: true,
    });
    expect(goodIdentity.status).toBe(200);
    expect(goodIdentity.body.identity.submittedInstagramHandle).toBe('snake_champ');
    expect(goodIdentity.body.identity.verificationStatus).toBe('USER_PROVIDED');

    // 7. Visitor B opens pasted link directly in Chrome (no referrer, plays anonymously)
    const trackB = await request(app)
      .post(`/api/track/${originalSlug}`)
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0')
      .send({ anonymousVisitorId: visitorB, clientReferrer: '' });
    expect(trackB.status).toBe(201);
    expect(trackB.body.trafficSource).toBe('DIRECT');

    // Verify Owner Overview
    const ov = await agent1.get('/api/analytics/overview?days=30');
    expect(ov.status).toBe(200);
    expect(ov.body.metrics.totalClicks).toBe(2);
    expect(ov.body.metrics.approximateUniqueVisitors).toBe(2);
    expect(ov.body.metrics.estimatedInstagramVisits).toBe(1);
    expect(ov.body.metrics.anonymousVisits).toBe(1);
    expect(ov.body.metrics.submittedHandlesCount).toBe(1);
    expect(ov.body.metrics.verifiedHandlesCount).toBe(0);
    expect(ov.body.metrics.gameStarts).toBe(1);
    expect(ov.body.metrics.topGameScore).toBe(40);
    expect(ov.body.metrics.filteredBotRequests).toBe(1);

    // Verify Visitors Table
    const visitors = await agent1.get('/api/analytics/visitors');
    expect(visitors.status).toBe(200);
    expect(visitors.body.visitors).toHaveLength(2);
    const champRow = visitors.body.visitors.find(
      (v: { instagramUsername: string | null }) => v.instagramUsername === 'snake_champ'
    );
    expect(champRow).toBeDefined();
    expect(champRow.verificationStatus).toBe('USER_PROVIDED');
    expect(champRow.highestScore).toBe(40);
  });

  it('enforces strict account isolation between User 1 and User 2', async () => {
    csrf2 = await getCsrf(agent2);
    const reg2 = await agent2
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrf2)
      .send({
        username: user2Name,
        password: passwordInitial,
        confirmPassword: passwordInitial,
      });
    expect(reg2.status).toBe(201);
    csrf2 = reg2.body.csrfToken;

    // User 2 has 0 clicks in overview
    const ov2 = await agent2.get('/api/analytics/overview');
    expect(ov2.status).toBe(200);
    expect(ov2.body.metrics.totalClicks).toBe(0);

    // User 2 cannot query User 1's linkId
    const snoopOverview = await agent2.get(
      `/api/analytics/overview?linkId=${originalLinkId}`
    );
    expect(snoopOverview.status).toBe(404);

    // User 2 cannot disable or rotate User 1's tracking link
    const snoopPatch = await agent2
      .patch(`/api/links/${originalLinkId}`)
      .set('X-CSRF-Token', csrf2)
      .send({ enabled: false });
    expect(snoopPatch.status).toBe(404);

    const snoopRotate = await agent2
      .post(`/api/links/${originalLinkId}/rotate`)
      .set('X-CSRF-Token', csrf2);
    expect(snoopRotate.status).toBe(404);
  });

  it('disables tracking link and blocks visitor tracking until re-enabled', async () => {
    const disableRes = await agent1
      .patch(`/api/links/${originalLinkId}`)
      .set('X-CSRF-Token', csrf1)
      .send({ enabled: false });
    expect(disableRes.status).toBe(200);
    expect(disableRes.body.link.enabled).toBe(false);

    const publicCheck = await request(app).get(`/api/u/${originalSlug}`);
    expect(publicCheck.status).toBe(200);
    expect(publicCheck.body.enabled).toBe(false);

    const disabledTrack = await request(app)
      .post(`/api/track/${originalSlug}`)
      .send({ anonymousVisitorId: 'vis_disabled_test' });
    expect(disabledTrack.status).toBe(403);
    expect(disabledTrack.body.disabled).toBe(true);

    // Re-enable and rotate
    const enableRes = await agent1
      .patch(`/api/links/${originalLinkId}`)
      .set('X-CSRF-Token', csrf1)
      .send({ enabled: true });
    expect(enableRes.body.link.enabled).toBe(true);

    const rotateRes = await agent1
      .post(`/api/links/${originalLinkId}/rotate`)
      .set('X-CSRF-Token', csrf1);
    expect(rotateRes.status).toBe(200);
    rotatedSlug = rotateRes.body.link.slug;
    expect(rotatedSlug).not.toBe(originalSlug);

    const oldSlugCheck = await request(app).get(`/api/u/${originalSlug}`);
    expect(oldSlugCheck.status).toBe(404);

    const newSlugCheck = await request(app).get(`/api/u/${rotatedSlug}`);
    expect(newSlugCheck.status).toBe(200);
    expect(newSlugCheck.body.enabled).toBe(true);
  });

  it('supports password change and recovery code reset', async () => {
    const pwRes = await agent1
      .post('/api/auth/password')
      .set('X-CSRF-Token', csrf1)
      .send({
        currentPassword: passwordInitial,
        newPassword: passwordUpdated,
        confirmNewPassword: passwordUpdated,
      });
    expect(pwRes.status).toBe(200);

    // Recover using first recovery code
    const recoverAgent = request.agent(app);
    const rCsrf = await getCsrf(recoverAgent);
    const recoverRes = await recoverAgent
      .post('/api/auth/recover')
      .set('X-CSRF-Token', rCsrf)
      .send({
        username: user1Name,
        recoveryCode: recoveryCodes1[0],
        newPassword: 'RecoveredPass789',
        confirmNewPassword: 'RecoveredPass789',
      });
    expect(recoverRes.status).toBe(200);
    expect(recoverRes.body.remainingRecoveryCodes).toBe(7);
  });

  it('enforces authentication rate limiting', async () => {
    const spamAgent = request.agent(app);
    const spamCsrf = await getCsrf(spamAgent);
    let saw429 = false;
    for (let i = 0; i < 20; i++) {
      const res = await spamAgent
        .post('/api/auth/login')
        .set('X-CSRF-Token', spamCsrf)
        .send({ username: user1Name, password: 'WrongPassword123' });
      if (res.status === 429) {
        saw429 = true;
        break;
      }
    }
    expect(saw429).toBe(true);
  });
});

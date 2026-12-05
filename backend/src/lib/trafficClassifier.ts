import { TrafficSource } from '@prisma/client';

export interface ClassificationInput {
  userAgent?: string | null;
  httpReferer?: string | null;
  clientReferrer?: string | null;
  appHost?: string | null;
}

export interface ClassificationResult {
  trafficSource: TrafficSource;
  referrerCategory: string;
  isBot: boolean;
}

const BOT_PATTERNS = [
  /facebookexternalhit/i,
  /facebot/i,
  /meta-externalagent/i,
  /googlebot/i,
  /bingbot/i,
  /yandexbot/i,
  /duckduckbot/i,
  /baiduspider/i,
  /slurp/i,
  /twitterbot/i,
  /whatsapp/i,
  /telegrambot/i,
  /slackbot/i,
  /discordbot/i,
  /linkedinbot/i,
  /pinterestbot/i,
  /bytespider/i,
  /gptbot/i,
  /claudebot/i,
  /semrushbot/i,
  /ahrefsbot/i,
  /headlesschrome/i,
  /lighthouse/i,
  /\bcurl\//i,
  /\bwget\//i,
  /python-requests/i,
  /python-urllib/i,
  /go-http-client/i,
  /\baxios\//i,
  /node-fetch/i,
  /undici/i,
  /\bspider\b/i,
  /\bcrawler\b/i,
];

function extractHostname(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.hostname.toLowerCase();
  } catch {
    return null;
  }
}

function isInstagramHost(hostname: string): boolean {
  return (
    hostname === 'instagram.com' ||
    hostname === 'instagr.am' ||
    hostname.endsWith('.instagram.com') ||
    hostname.endsWith('.instagr.am')
  );
}

/**
 * Best-effort traffic-source classification using legitimate user-agent and referrer signals.
 * Never claims guaranteed Instagram identity verification because referrers can be stripped
 * and user-agents can be spoofed.
 */
export function classifyTraffic(input: ClassificationInput): ClassificationResult {
  const ua = (input.userAgent ?? '').trim();
  const isBot = ua.length > 0 && BOT_PATTERNS.some((pattern) => pattern.test(ua));

  const appHostname = extractHostname(input.appHost) ?? input.appHost?.toLowerCase() ?? null;
  const clientHost = extractHostname(input.clientReferrer);
  const headerHost = extractHostname(input.httpReferer);

  const effectiveHost =
    clientHost && clientHost !== appHostname
      ? clientHost
      : headerHost && headerHost !== appHostname
        ? headerHost
        : null;

  // 1. Instagram in-app WebView user-agent (legitimate UA token on iOS/Android Instagram app)
  if (/\bInstagram\b/i.test(ua)) {
    return {
      trafficSource: TrafficSource.INSTAGRAM_IN_APP,
      referrerCategory: effectiveHost && isInstagramHost(effectiveHost) ? effectiveHost : 'instagram_in_app',
      isBot,
    };
  }

  // 2. Instagram referral domain (e.g. l.instagram.com, m.instagram.com)
  if (effectiveHost && isInstagramHost(effectiveHost)) {
    return {
      trafficSource: TrafficSource.INSTAGRAM_REFERRAL,
      referrerCategory: effectiveHost,
      isBot,
    };
  }

  // 3. Other external referral domain
  if (effectiveHost) {
    return {
      trafficSource: TrafficSource.OTHER_REFERRAL,
      referrerCategory: effectiveHost.slice(0, 100),
      isBot,
    };
  }

  // 4. Direct visit (no external referrer, recognizable browser user-agent)
  if (/Mozilla\/5\.0|AppleWebKit|Chrome|Safari|Firefox|Edg/i.test(ua)) {
    return {
      trafficSource: TrafficSource.DIRECT,
      referrerCategory: 'direct',
      isBot,
    };
  }

  // 5. Unknown source
  return {
    trafficSource: TrafficSource.UNKNOWN,
    referrerCategory: 'unknown',
    isBot,
  };
}

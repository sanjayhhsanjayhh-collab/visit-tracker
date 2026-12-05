const VISITOR_ID_KEY = 'instatrace_visitor_id';
const SESSION_KEY = 'instatrace_session_key';
const HIGH_SCORE_KEY = 'instatrace_snake_highscore';

function generateRandomId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

/**
 * Privacy-conscious first-party browser identifier stored in localStorage.
 * No invasive device fingerprinting is used; clearing storage creates a fresh ID.
 */
export function getAnonymousVisitorId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created = generateRandomId('v');
    localStorage.setItem(VISITOR_ID_KEY, created);
    return created;
  } catch {
    return generateRandomId('v');
  }
}

export function getVisitorSessionKey(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created = generateRandomId('s');
    sessionStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return generateRandomId('s');
  }
}

export function getLocalHighScore(): number {
  try {
    const raw = localStorage.getItem(HIGH_SCORE_KEY);
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

export function saveLocalHighScore(score: number): number {
  const current = getLocalHighScore();
  const next = Math.max(current, Math.floor(score));
  try {
    localStorage.setItem(HIGH_SCORE_KEY, String(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ?? '';

let cachedCsrfToken: string | null = null;

export class ApiError extends Error {
  status: number;
  details?: Record<string, string[]>;
  data?: unknown;

  constructor(
    message: string,
    status: number,
    details?: Record<string, string[]>,
    data?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.data = data;
  }
}

export function setCsrfToken(token: string | null) {
  cachedCsrfToken = token;
}

export async function ensureCsrfToken(): Promise<string> {
  if (cachedCsrfToken) return cachedCsrfToken;
  const res = await fetch(`${API_BASE}/api/auth/csrf`, {
    method: 'GET',
    credentials: 'include',
  });
  if (!res.ok) {
    throw new ApiError('Failed to initialize security token', res.status);
  }
  const data = (await res.json()) as { csrfToken: string };
  cachedCsrfToken = data.csrfToken;
  return data.csrfToken;
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  requireCsrf?: boolean;
}

export async function apiFetch<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const needsCsrf =
    options.requireCsrf ?? (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS');

  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (needsCsrf) {
    const token = await ensureCsrfToken();
    headers['X-CSRF-Token'] = token;
  }

  const doRequest = () =>
    fetch(`${API_BASE}${path}`, {
      ...options,
      method,
      credentials: 'include',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

  let res = await doRequest();

  // Retry once if CSRF token was rotated or expired
  if (res.status === 403 && needsCsrf) {
    const errBody = await res.clone().json().catch(() => null);
    if (errBody?.error && String(errBody.error).toLowerCase().includes('csrf')) {
      cachedCsrfToken = null;
      headers['X-CSRF-Token'] = await ensureCsrfToken();
      res = await doRequest();
    }
  }

  const json = await res.json().catch(() => null);

  if (json?.csrfToken) {
    cachedCsrfToken = json.csrfToken;
  }

  if (!res.ok) {
    throw new ApiError(
      json?.error || `Request failed (${res.status})`,
      res.status,
      json?.details,
      json
    );
  }

  return json as T;
}

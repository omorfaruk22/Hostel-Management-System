import type { ApiResponse, LoginResponse, AuthUser } from './types';

// Default: same-origin `/api/v1`, proxied to the backend by Next rewrites (see next.config.mjs).
// Set NEXT_PUBLIC_API_URL only to bypass the proxy (e.g. absolute URL on Vercel → separate API host).
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '/api/v1';

const TOKEN_KEY = 'hms_access_token';

/**
 * The backend stores money as BSON Decimal128 and serves mostly `.lean()`
 * documents, so money arrives as `{ $numberDecimal: "1234.50" }`.
 * Unwrap those (recursively) into plain numbers so the rest of the app
 * can safely use toLocaleString/Math/comparisons.
 */
function unwrapDecimal128(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(unwrapDecimal128);
  if (value && typeof value === 'object') {
    const rec = value as Record<string, unknown>;
    const keys = Object.keys(rec);
    if (keys.length === 1 && typeof rec.$numberDecimal === 'string') {
      const n = Number(rec.$numberDecimal);
      return Number.isNaN(n) ? 0 : n;
    }
    const out: Record<string, unknown> = {};
    for (const k of keys) out[k] = unwrapDecimal128(rec[k]);
    return out;
  }
  return value;
}

export const tokenStore = {
  get: () => (typeof window === 'undefined' ? null : window.localStorage.getItem(TOKEN_KEY)),
  set: (token: string | null) => {
    if (typeof window === 'undefined') return;
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  },
};

export class ApiRequestError extends Error {
  status: number;
  code?: string;
  details?: unknown;
  constructor(status: number, message: string, code?: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  formData?: FormData;
  /** skip auth header (login/forgot-password) */
  anonymous?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, formData, anonymous } = options;
  const headers: Record<string, string> = {};
  if (!anonymous) {
    const token = tokenStore.get();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  let payload: BodyInit | undefined;
  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${API_URL}${path}`, { method, headers, body: payload, credentials: 'include' });
  let json: ApiResponse<T> | null = null;
  try {
    json = (await res.json()) as ApiResponse<T>;
  } catch {
    throw new ApiRequestError(res.status, `সার্ভার থেকে অবৈধ রেসপন্স (${res.status})`);
  }
  if (!res.ok || !json || json.success === false) {
    const err = json?.error;
    throw new ApiRequestError(res.status, err?.message ?? `অনুরোধ ব্যর্থ হয়েছে (${res.status})`, err?.code, err?.details);
  }
  return unwrapDecimal128((json as ApiResponse<T>).data) as T;
}

export const api = {
  get: <T>(path: string) => apiRequest<T>(path),
  post: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'POST', body }),
  patch: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PUT', body }),
  del: <T>(path: string) => apiRequest<T>(path, { method: 'DELETE' }),
  login: (email: string, password: string) =>
    apiRequest<LoginResponse>('/auth/login', { method: 'POST', body: { email, password }, anonymous: true }),
  me: () => apiRequest<AuthUser>('/auth/me'),
  logout: () => apiRequest('/auth/logout', { method: 'POST' }).catch(() => undefined),
  forgotPassword: (email: string) => apiRequest('/auth/forgot-password', { method: 'POST', body: { email }, anonymous: true }),
  resetPassword: (token: string, password: string) =>
    apiRequest('/auth/reset-password', { method: 'POST', body: { token, password }, anonymous: true }),
};

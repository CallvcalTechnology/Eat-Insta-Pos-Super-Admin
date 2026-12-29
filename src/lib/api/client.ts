// From pos-business ee9e134 (src/lib/api/client.ts), changed for the admin; keep the rest in step.
// Typed HTTP client for pos-backend.
//
// Three things it guarantees so no screen has to think about them:
//   1. Every error becomes an ApiError with the backend's stable machine `code`
//      (ADVANCED_SETUP, CONFLICT, VALIDATION_FAILED, …) and per-field `details`.
//   2. A 401 triggers one refresh attempt, and concurrent 401s share it.
//   3. Responses are unwrapped from the { success, data } envelope.
//
// What the admin changes (EATINSTA_O1 plan, W1):
//   - API_BASE defaults to pos-backend on :4210, the port O1 runs it on.
//   - The refresh token lives in an HttpOnly cookie the server sets
//     (`X-Session-Cookie: 1`, pos-backend src/modules/auth/session-cookie.ts),
//     never in page storage, so the session survives a new tab or a browser
//     restart until it expires on the server or the admin signs out. Only the
//     15-minute access token is kept, in sessionStorage.
//   - The business picked at sign-in is stored and sent with every refresh,
//     so an admin with several businesses is never asked to pick again (the
//     server answers `accessToken: null` to a refresh without one).
//   - `startSession` turns a sign-in answer into a usable session.
//   - ErrorCode gains the install API's four codes.
//   - A protected change (pos-backend D76: secrets, sign-in and payment settings,
//     email sending, admin access) answered 403 CONFIRM_CODE_REQUIRED is handed
//     to the confirm handler (components/auth/confirm-code-dialog.tsx), which asks
//     for the emailed code, or a passkey (D93), and sends the same request again with
//     X-Confirm-Code or X-Confirm-Passkey.
//     No screen has to know which changes are protected.

import type { ApiEnvelope, Tokens } from './types';

export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE?.replace(/\/$/, '') ?? 'http://localhost:4210';

const ACCESS_KEY = 'eia.accessToken';
const REFRESH_KEY = 'eia.refreshToken';
const TENANT_KEY = 'eia.tenantId';
const AUTH_EVENT = 'eia:auth';

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION_FAILED'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'TOKEN_INVALID'
  | 'FORBIDDEN'
  | 'TENANT_INACTIVE'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'IN_USE'
  | 'ADVANCED_SETUP'
  | 'EXTERNALLY_MANAGED'
  | 'ENGINE_RULE'
  | 'RATE_LIMITED'
  | 'BUSY'
  | 'INTERNAL'
  | 'NETWORK'
  // A chosen file that can no longer be read (upload.ts).
  | 'FILE_CHANGED'
  // The install API's codes (pos-backend src/core/errors.ts, O1 plan D3).
  | 'INSTALL_AUTH_FAILED'
  | 'ACTIVATION_KEY_INVALID'
  | 'ACTIVATION_KEY_REVOKED'
  | 'INSTALL_LIMIT'
  // What `POST /v1/auth/google` answers for a Google account with no Eatinsta
  // account at all, now that `signInOnly: true` goes with every exchange
  // (EATINSTA_O2_GOOGLE_ONLY_PLAN, O2-R7).
  | 'NO_ACCOUNT'
  // A protected change needs the code emailed to the admin (pos-backend D76).
  | 'CONFIRM_CODE_REQUIRED'
  | 'CONFIRM_CODE_WRONG';

export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly status: number,
    readonly details?: Record<string, unknown>,
    /**
     * The sentence the SERVER sent, or null when it sent none.
     *
     * `message` is not that: when a body carries no message it falls back to
     * the status text or to "Request failed", so a screen that shows
     * `error.message` to prefer the server's own words ends up showing ours
     * dressed up as theirs. This is the one that is safe to put in front of a
     * user as "what the server said".
     */
    readonly serverMessage: string | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /**
   * The edit lost an optimistic-lock race and the caller should reload.
   *
   * Not every 409 is one of these: the backend also returns CONFLICT for
   * business rules like a duplicate name. It tells them apart by what it puts
   * in `details` — `currentVersion` for a lock race, `field` for a rule — and
   * conflating the two told people "someone else saved this" when they had
   * simply reused a name.
   */
  get isStale(): boolean {
    return this.code === 'CONFLICT' && this.details?.currentVersion !== undefined;
  }

  /** The field the server blamed, so a form can mark it. */
  get conflictField(): string | null {
    const f = this.details?.field;
    return typeof f === 'string' ? f : null;
  }

  /** The item uses a feature the simple editor cannot represent. */
  get isAdvanced(): boolean {
    return this.code === 'ADVANCED_SETUP';
  }

  get isReadOnlyBrand(): boolean {
    return this.code === 'EXTERNALLY_MANAGED';
  }

  /** Field name → message, for react-hook-form setError. */
  fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {};
    const d = this.details;
    if (!d) return out;
    // `fields` first, because that is what THIS backend sends: `parse()` in
    // pos-backend/src/http/context.ts:50-55 builds
    // `details.fields = { "<dotted path>": ["<message>"] }`. The other three are
    // kept for zod's own `flatten()` shape and for any route that uses it —
    // but reading only those meant every 422 from this server arrived empty,
    // and the form fell back to a generic sentence with nothing marked.
    const issues = (d.fields ?? d.issues ?? d.fieldErrors ?? d.errors) as unknown;
    if (Array.isArray(issues)) {
      for (const i of issues as Array<{ path?: unknown[]; message?: string }>) {
        const path = Array.isArray(i.path) ? i.path.join('.') : '';
        if (path && i.message) out[path] = i.message;
      }
    } else if (issues && typeof issues === 'object') {
      for (const [k, v] of Object.entries(issues as Record<string, unknown>)) {
        out[k] = Array.isArray(v) ? String(v[0]) : String(v);
      }
    }
    return out;
  }
}

// ── token storage ──────────────────────────────────────────────────────────
//
// The long-lived secret, the refresh token, is an HttpOnly cookie on the API's
// sign-in routes' path: no script on this page can read it. What the page keeps:
//   - the access token (15 minutes) in sessionStorage, per tab;
//   - the business picked at sign-in in localStorage. It is an id, not a
//     secret, and a new tab needs it to refresh into the same business.
// A server that does not know the cookie yet still answers a refresh token in
// the body; it is then kept in sessionStorage as before, so the admin works
// against an older pos-backend (just without the longer session).

function readSession(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function readLocal(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export const tokenStore = {
  get access(): string | null {
    return readSession(ACCESS_KEY);
  },
  /** Only from a server without the session cookie; null otherwise. */
  get refresh(): string | null {
    return readSession(REFRESH_KEY);
  },
  /** The business picked at sign-in; every refresh sends it. */
  get tenantId(): string | null {
    return readLocal(TENANT_KEY);
  },
  save(t: { accessToken: string; refreshToken?: string | null }, tenantId?: string | null) {
    try {
      window.sessionStorage.setItem(ACCESS_KEY, t.accessToken);
      if (t.refreshToken) window.sessionStorage.setItem(REFRESH_KEY, t.refreshToken);
      else window.sessionStorage.removeItem(REFRESH_KEY);
      if (tenantId) window.localStorage.setItem(TENANT_KEY, tenantId);
    } catch {
      /* storage refused (sandboxed frame): the session lives in memory only */
    }
    window.dispatchEvent(new Event(AUTH_EVENT));
  },
  clear() {
    try {
      window.sessionStorage.removeItem(ACCESS_KEY);
      window.sessionStorage.removeItem(REFRESH_KEY);
      window.localStorage.removeItem(TENANT_KEY);
    } catch {
      /* ignore */
    }
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(AUTH_EVENT));
  },
};

/** The refresh body: the stored business goes with it whenever there is one.
 *  No refresh token in it when the cookie carries it. */
function refreshBody(refreshToken: string | null | undefined, tenantId: string | null): { refreshToken?: string; tenantId?: string } {
  return { ...(refreshToken ? { refreshToken } : {}), ...(tenantId ? { tenantId } : {}) };
}

/** The sign-in routes (auth-gate.test.tsx pins which) ask for the session cookie and let the
 *  browser send it. No other call carries credentials. */
const AUTH_ROUTES = new Set(['/v1/auth/google', '/v1/auth/logout', '/v1/auth/me', '/v1/auth/passkey', '/v1/auth/refresh']);
function authCookieInit(path: string): Pick<RequestInit, 'credentials'> & { headers: Record<string, string> } | null {
  return AUTH_ROUTES.has(path) ? { credentials: 'include', headers: { 'x-session-cookie': '1' } } : null;
}

// ── refresh, shared between concurrent 401s ────────────────────────────────

/**
 * One refresh call. The cookie (or, from an older server, the stored token)
 * rotates on every use, so this is the only place that spends it.
 */
async function refreshOnce(): Promise<boolean> {
  const tenantId = tokenStore.tenantId;
  const cookie = authCookieInit('/v1/auth/refresh')!;
  const res = await fetch(`${API_BASE}/v1/auth/refresh`, {
    method: 'POST',
    credentials: cookie.credentials,
    headers: { 'content-type': 'application/json', ...cookie.headers },
    body: JSON.stringify(refreshBody(tokenStore.refresh, tenantId)),
  });
  if (!res.ok) return false;
  const body = (await res.json()) as ApiEnvelope<Tokens>;
  // No access token means the server wants a business picked: without one
  // stored there is nothing to retry with, so this is a lost session.
  const accessToken = body.data?.accessToken;
  if (!accessToken) return false;
  tokenStore.save({ accessToken, refreshToken: body.data.refreshToken }, tenantId ?? body.data.tenantId);
  return true;
}

/**
 * Run a refresh with no other tab of this admin refreshing at the same time.
 *
 * Every tab shares one cookie and the server rotates it on use: two tabs
 * refreshing at once would send the same cookie, and the loser would be told
 * its session is gone. The Web Locks API queues them, so the second tab sends
 * the cookie the first one just received. Where it is missing, one retry after
 * a short wait covers the same race.
 */
async function acrossTabs(run: () => Promise<boolean>): Promise<boolean> {
  const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (locks?.request) return locks.request('eia-auth-refresh', run);
  if (await run()) return true;
  await new Promise((r) => setTimeout(r, 400));
  return run();
}

/**
 * Bring back the session from the cookie when this tab holds no access token:
 * a new tab, or the browser opened again. True when there is a session now.
 */
export async function restoreSession(): Promise<boolean> {
  if (tokenStore.access) return true;
  return refreshTokens();
}

let refreshInFlight: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      return await acrossTabs(refreshOnce);
    } catch {
      return false;
    } finally {
      // Cleared synchronously as the promise settles. Deferring this (e.g. via
      // setTimeout) would let a later 401 join an ALREADY-RESOLVED refresh,
      // retry with the stale token and then sign the user out for nothing.
      // Callers that arrive while a refresh is genuinely in flight still share
      // it, because this assignment happens strictly after they attached.
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

/**
 * Keep only a `next` that is a path on this site.
 *
 * `onSessionLost` below writes `?next=<path>` and the login screen navigates to
 * whatever comes back, so anything that reaches that param is a redirect this
 * app performs on a visitor's behalf. A full URL there sends them off-site with
 * our domain in the link they clicked, which is the shape of a phishing step;
 * `router.replace("https://evil.test")` will happily do it.
 *
 * STRING CHECKS ALONE ARE NOT ENOUGH, which is how this was wrong before.
 * The URL parser *strips* tab, LF and CR out of a href before resolving it, so
 * `"/\t/evil.test"` — one leading slash, no second slash, no backslash, and
 * therefore past every prefix test — is re-read as `"//evil.test"`, a
 * protocol-relative URL, and the visitor lands on another origin. Measured, not
 * theorised: `%09`, `%0A` and `%0D` each sent a real Chrome to `http://evil.test/`
 * from a real sign-in.
 *
 * So the value is now PARSED rather than pattern-matched. It is resolved against
 * a sentinel origin and has to still be on it; what comes back is the parser's
 * own normalised path, not the caller's string, so there is no second
 * interpretation left for the browser to make. The prefix checks are kept in
 * front of it as a cheap, readable first pass.
 *
 * Rejected therefore: "https://evil.test" (scheme), "//evil.test"
 * (protocol-relative), "/\evil.test" (normalised to protocol-relative),
 * "/\t/evil.test" and its LF/CR twins, and "javascript:…". Anything rejected
 * falls back to the app's own landing route rather than failing the sign-in.
 */
export function safeNextPath(next: string | null | undefined, fallback = '/overview'): string {
  if (!next || !next.startsWith('/')) return fallback;
  if (next.startsWith('//') || next.startsWith('/\\')) return fallback;
  // Any C0 control, DEL or literal whitespace is refused outright. A real path
  // carries these percent-encoded; unencoded, they are only ever an attempt to
  // smuggle something past a string check.
  if (/[\u0000-\u001F\u007F\s]/.test(next)) return fallback;
  // SENTINEL_ORIGIN, not location.origin: this has to behave identically on the
  // server, where there is no location, and the only question being asked is
  // "did this value stay relative".
  try {
    const parsed = new URL(next, SENTINEL_ORIGIN);
    if (parsed.origin !== SENTINEL_ORIGIN) return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/** An origin that cannot exist, used only to resolve a relative path for checking. */
const SENTINEL_ORIGIN = 'https://pos.invalid';

function onSessionLost() {
  tokenStore.clear();
  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
    // A hard navigation on purpose. This runs in the fetch layer, outside React,
    // where no router is in scope — and a full reload is what we want anyway, so
    // no query cache or component state survives a lost session.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
  }
}

// ── request ────────────────────────────────────────────────────────────────

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  /** Skip the Authorization header and the refresh dance (login, refresh). */
  anonymous?: boolean;
  signal?: AbortSignal;
  /** What the admin confirmed a protected change with. */
  confirm?: ConfirmProof;
}

// ── protected changes: the emailed code, or a passkey ───────────────────────

/** The emailed code (X-Confirm-Code), or what a passkey signed, base64url (X-Confirm-Passkey). */
export type ConfirmProof = { code: string } | { passkey: string };

/**
 * Asks the admin for the emailed code or a passkey and runs `retry` with it; resolves with
 * what the retried request answered, or rejects (wrong code given up on, or
 * cancelled). Set once by the confirm dialog, which is mounted in the shell.
 */
export type ConfirmHandler = (retry: (proof: ConfirmProof) => Promise<unknown>) => Promise<unknown>;

let confirmHandler: ConfirmHandler | null = null;

export function setConfirmHandler(handler: ConfirmHandler | null): void {
  confirmHandler = handler;
}

export function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = new URL(`${API_BASE}${path.startsWith('/') ? path : `/${path}`}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }
  }
  return url.toString();
}

export async function toApiError(res: Response): Promise<ApiError> {
  let code: ErrorCode = 'INTERNAL';
  let message = res.statusText || 'Request failed';
  let serverMessage: string | null = null;
  let details: Record<string, unknown> | undefined;
  try {
    const body = (await res.json()) as {
      code?: string;
      message?: string;
      error?: string;
      details?: Record<string, unknown>;
    };
    if (body.code) code = body.code as ErrorCode;
    serverMessage = body.message ?? body.error ?? null;
    message = serverMessage ?? message;
    details = body.details;
  } catch {
    /* non-JSON body */
  }
  return new ApiError(code, message, res.status, details, serverMessage);
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, anonymous = false, signal } = opts;

  const send = async (): Promise<Response> => {
    const cookie = authCookieInit(path);
    const headers: Record<string, string> = { accept: 'application/json', ...cookie?.headers };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (opts.confirm) {
      if ('code' in opts.confirm) headers['x-confirm-code'] = opts.confirm.code;
      else headers['x-confirm-passkey'] = opts.confirm.passkey;
    }
    if (!anonymous) {
      const token = tokenStore.access;
      if (token) headers.authorization = `Bearer ${token}`;
    }
    return fetch(buildUrl(path, query), {
      method,
      headers,
      ...(cookie && { credentials: cookie.credentials }),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  };

  let res: Response;
  try {
    res = await send();
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError('NETWORK', 'Could not reach the server. Check your connection.', 0);
  }

  if (res.status === 401 && !anonymous) {
    const refreshed = await refreshTokens();
    if (refreshed) {
      try {
        res = await send();
      } catch {
        throw new ApiError('NETWORK', 'Could not reach the server.', 0);
      }
    }
    if (res.status === 401) {
      onSessionLost();
      throw new ApiError('UNAUTHENTICATED', 'Your session has expired. Please sign in again.', 401);
    }
  }

  if (!res.ok) {
    const error = await toApiError(res);
    // The first answer to a protected change: ask for the proof, then the same
    // request again with it. A retry that still fails goes back to the dialog.
    if (error.code === 'CONFIRM_CODE_REQUIRED' && !opts.confirm && confirmHandler) {
      return (await confirmHandler((proof) => request<T>(path, { ...opts, confirm: proof }))) as T;
    }
    throw error;
  }
  if (res.status === 204) return undefined as T;

  const payload = (await res.json()) as ApiEnvelope<T> | T;
  if (payload && typeof payload === 'object' && 'success' in payload && 'data' in payload) {
    return (payload as ApiEnvelope<T>).data;
  }
  return payload as T;
}

export const api = {
  get: <T>(path: string, query?: RequestOptions['query'], signal?: AbortSignal) =>
    request<T>(path, { method: 'GET', query, signal }),
  post: <T>(path: string, body?: unknown, query?: RequestOptions['query']) =>
    request<T>(path, { method: 'POST', body, query }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
  del: <T>(path: string, query?: RequestOptions['query']) =>
    request<T>(path, { method: 'DELETE', query }),
};

// ── turning a sign-in answer into a session ────────────────────────────────

/**
 * Store a session from what a sign-in answered, picking a business first when
 * the answer has none.
 *
 * pos-backend answers `accessToken: null` to someone who works for several
 * businesses: an access token is always for one business, and the admin's
 * lists belong to none. So the admin picks the first business with
 * `POST /v1/auth/refresh` before anything else, and stores that business so
 * every later refresh asks for it again (see `refreshBody`).
 *
 * An account with no business at all can hold no access token, so it cannot
 * use the admin; that is refused here and nothing is stored.
 */
export async function startSession(tokens: Tokens): Promise<void> {
  if (tokens.accessToken) {
    tokenStore.save({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken }, tokens.tenantId);
    return;
  }
  const first = tokens.tenants?.[0];
  if (!first) {
    throw new ApiError(
      'FORBIDDEN',
      'This account has no business on this server, so it cannot sign in to the admin.',
      403,
      undefined,
      null,
    );
  }
  const picked = await request<Tokens>('/v1/auth/refresh', {
    method: 'POST',
    body: refreshBody(tokens.refreshToken, first.tenantId),
    anonymous: true,
  });
  if (!picked.accessToken) {
    // Status 0: nothing failed over HTTP — the answer simply held no session
    // this client can use. `describeError` shows a status-0 sentence as ours,
    // which this is; a 500 here would be read as the server's and replaced.
    throw new ApiError('INTERNAL', 'Could not sign in. Please try again.', 0);
  }
  tokenStore.save({ accessToken: picked.accessToken, refreshToken: picked.refreshToken }, first.tenantId);
}

// ── session presence, hydration-safe ───────────────────────────────────────

/** Subscribes to sign-in and sign-out in this tab (the access token is per tab). */
function subscribeToToken(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', onChange);
  window.addEventListener(AUTH_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(AUTH_EVENT, onChange);
  };
}

export const tokenPresence = {
  subscribe: subscribeToToken,
  /** On the client, after hydration. */
  get: () => Boolean(tokenStore.access),
  /** On the server and during hydration — sessionStorage does not exist there, so
   *  both renders agree on `false` and React swaps in the real value after. */
  getServer: () => false,
};

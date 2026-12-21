// The admin's HTTP client: where tokens live, how a refresh keeps the business
// picked at sign-in, and where a hostile ?next= lands.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, restoreSession, safeNextPath, startSession, tokenStore } from '@/lib/api/client';
import type { SessionTokens } from '@/lib/api/types';

const T1 = '0193a000-0000-7000-8000-000000000001';
const T2 = '0193a000-0000-7000-8000-000000000002';

const ok = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ success: true, data }), { status, headers: { 'content-type': 'application/json' } });
const fail = (code: string, message: string, status: number) =>
  new Response(JSON.stringify({ success: false, code, message }), { status, headers: { 'content-type': 'application/json' } });

const TENANTS = [
  { tenantId: T1, tenantName: 'Alpha Kitchen', tenantSlug: 'alpha', staffId: 's1', displayName: 'Consultant' },
  { tenantId: T2, tenantName: 'Beta Cafe', tenantSlug: 'beta', staffId: 's2', displayName: 'Consultant' },
];

const session = (over: Partial<SessionTokens>): SessionTokens => ({
  user: { id: 'u1', name: 'Consultant' },
  tenants: TENANTS,
  tenantId: T1,
  accessToken: 'access-t1',
  accessTokenExpiresIn: 900,
  refreshToken: 'refresh-token-0000000000000001',
  ...over,
});

interface Call {
  path: string;
  method: string;
  auth: string | null;
  body: unknown;
}
let calls: Call[];

function stubFetch(answer: (path: string, n: number) => Response) {
  calls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const path = new URL(url).pathname;
      const headers = (init.headers ?? {}) as Record<string, string>;
      calls.push({
        path,
        method: init.method ?? 'GET',
        auth: headers.authorization ?? null,
        body: init.body ? JSON.parse(String(init.body)) : undefined,
      });
      return answer(path, calls.filter((c) => c.path === path).length);
    }),
  );
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
});
afterEach(() => vi.unstubAllGlobals());

describe('the token store', () => {
  it('only the access token is in page storage; the refresh token never is (HttpOnly cookie)', () => {
    tokenStore.save({ accessToken: 'access-1' }, T1);

    expect(window.sessionStorage.getItem('eia.accessToken')).toBe('access-1');
    expect(window.sessionStorage.getItem('eia.refreshToken')).toBeNull();
    // The business is an id, not a secret: a new tab needs it to refresh into it.
    expect(window.localStorage.getItem('eia.tenantId')).toBe(T1);
    expect(Object.keys(window.localStorage)).toEqual(['eia.tenantId']);
    expect(tokenStore.access).toBe('access-1');
    expect(tokenStore.tenantId).toBe(T1);

    tokenStore.clear();
    expect(window.sessionStorage.getItem('eia.accessToken')).toBeNull();
    expect(window.localStorage.length).toBe(0);
  });

  it('a server without the cookie still answers a refresh token, kept per tab as before', () => {
    tokenStore.save({ accessToken: 'access-1', refreshToken: 'refresh-1' }, T1);
    expect(window.sessionStorage.getItem('eia.refreshToken')).toBe('refresh-1');
    expect(Object.keys(window.localStorage)).toEqual(['eia.tenantId']);
  });

  it('a new tab with no access token restores the session from the cookie', async () => {
    window.localStorage.setItem('eia.tenantId', T2);
    stubFetch(() => ok(session({ tenantId: T2, accessToken: 'access-restored', refreshToken: undefined })));
    const fetchMock = vi.mocked(fetch);

    await expect(restoreSession()).resolves.toBe(true);

    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ path: '/v1/auth/refresh', method: 'POST' });
    expect(calls[0]!.body).toEqual({ tenantId: T2 });
    const init = fetchMock.mock.calls[0]![1]!;
    expect(init.credentials).toBe('include');
    expect((init.headers as Record<string, string>)['x-session-cookie']).toBe('1');
    expect(tokenStore.access).toBe('access-restored');
    expect(tokenStore.refresh).toBeNull();
  });

  it('no cookie session: restore says no and stores nothing', async () => {
    stubFetch(() => fail('TOKEN_INVALID', 'Session expired', 401));
    await expect(restoreSession()).resolves.toBe(false);
    expect(tokenStore.access).toBeNull();
  });

  it('only the sign-in routes carry credentials', async () => {
    tokenStore.save({ accessToken: 'access-1' }, T1);
    stubFetch(() => ok({}));
    await api.get('/v1/platform/me');
    const init = vi.mocked(fetch).mock.calls[0]![1]!;
    expect(init.credentials).toBeUndefined();
    expect((init.headers as Record<string, string>)['x-session-cookie']).toBeUndefined();
  });

  it('a sign-in with one business keeps that business for later refreshes', async () => {
    stubFetch(() => ok({}));
    await startSession(session({ tenants: [TENANTS[0]!] }));
    expect(calls).toHaveLength(0);
    expect(tokenStore.access).toBe('access-t1');
    expect(tokenStore.tenantId).toBe(T1);
  });
});

describe('several businesses', () => {
  it('startSession picks the first business before anything else', async () => {
    stubFetch((path) =>
      path === '/v1/auth/refresh'
        ? ok(session({ accessToken: 'access-t1-picked', refreshToken: 'refresh-token-0000000000000002' }))
        : fail('NOT_FOUND', 'no', 404),
    );

    await startSession(session({ tenantId: null, accessToken: null }));

    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ path: '/v1/auth/refresh', method: 'POST', auth: null });
    expect(calls[0]!.body).toEqual({ refreshToken: 'refresh-token-0000000000000001', tenantId: T1 });
    expect(tokenStore.access).toBe('access-t1-picked');
    expect(tokenStore.refresh).toBe('refresh-token-0000000000000002');
    expect(tokenStore.tenantId).toBe(T1);
  });

  it('an account with no business cannot start a session, and nothing is stored', async () => {
    stubFetch(() => ok({}));
    await expect(startSession(session({ tenants: [], tenantId: null, accessToken: null }))).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    expect(calls).toHaveLength(0);
    expect(tokenStore.access).toBeNull();
  });

  it('an admin with several businesses stays signed in across an access-token refresh', async () => {
    tokenStore.save({ accessToken: 'access-stale', refreshToken: 'refresh-token-0000000000000003' }, T2);
    const me = { userId: 'u1', name: 'Consultant', grantedAt: '2026-11-30T10:00:00.000Z' };
    stubFetch((path, n) => {
      if (path === '/v1/platform/me') return n === 1 ? fail('TOKEN_INVALID', 'Token expired', 401) : ok(me);
      if (path === '/v1/auth/refresh')
        return ok(session({ tenantId: T2, accessToken: 'access-fresh', refreshToken: 'refresh-token-0000000000000004' }));
      return fail('NOT_FOUND', 'no', 404);
    });

    await expect(api.get('/v1/platform/me')).resolves.toEqual(me);

    const refresh = calls.find((c) => c.path === '/v1/auth/refresh')!;
    // The stored business goes with the refresh, so the server does not answer
    // "pick a business" (accessToken: null) and sign the admin out.
    expect(refresh.body).toEqual({ refreshToken: 'refresh-token-0000000000000003', tenantId: T2 });
    expect(calls.map((c) => c.path)).toEqual(['/v1/platform/me', '/v1/auth/refresh', '/v1/platform/me']);
    expect(calls[2]!.auth).toBe('Bearer access-fresh');
    expect(tokenStore.tenantId).toBe(T2);
    expect(tokenStore.refresh).toBe('refresh-token-0000000000000004');
  });
});

describe('where a sign-in lands', () => {
  it('a next path that is not ours falls back to /overview', () => {
    for (const bad of ['https://evil.test', '//evil.test', '/\\evil.test', '/\t/evil.test', 'javascript:alert(1)', '', null]) {
      expect(safeNextPath(bad)).toBe('/overview');
    }
    expect(safeNextPath('/keys/abc?x=1')).toBe('/keys/abc?x=1');
  });
});

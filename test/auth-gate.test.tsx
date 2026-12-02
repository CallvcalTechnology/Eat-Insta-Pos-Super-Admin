// Sign-in and the platform-admin gate: Google is the only way in
// (EATINSTA_O2_GOOGLE_ONLY_PLAN, G3; O2-R1), only a platform admin reaches the
// shell, the admin offers no way to sign up, and a multi-business account still
// gets a usable session.

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from './utils';

// The Google button renders only with a client ID, which Next inlines at build
// time; here it has to exist before the module is first read.
const gis = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
  return { callback: null as null | ((r: { credential?: string }) => void) };
});

import AppLayout from '@/app/(app)/layout';
import { AuthScreen } from '@/components/auth/auth-screen';
import { GOOGLE_SIGN_IN_FAILED, NO_ACCOUNT_FOR_GOOGLE } from '@/components/auth/google-button';
import { tokenStore } from '@/lib/api/client';
import { authApi } from '@/lib/api/endpoints';

const repoRoot = path.resolve(__dirname, '..');

/** Every source file under `src`, so a pin cannot be dodged by moving code. */
function sources(dir = path.join(repoRoot, 'src')): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return sources(full);
    return /\.(ts|tsx|css)$/.test(e.name) ? [full] : [];
  });
}

/** The only `/v1/auth` routes this admin may name (O2-R1). */
const AUTH_ROUTES = ['/v1/auth/google', '/v1/auth/logout', '/v1/auth/me', '/v1/auth/refresh'];

const replace = vi.fn();
let search: URLSearchParams;
let pathname = '/installs';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => pathname,
  useSearchParams: () => search,
}));

const T1 = '0193a000-0000-7000-8000-000000000001';
const T2 = '0193a000-0000-7000-8000-000000000002';
const ONE = [{ tenantId: T1, tenantName: 'Spice Route', tenantSlug: 'spice', staffId: 's1', displayName: 'Owner' }];
const TWO = [...ONE, { tenantId: T2, tenantName: 'Zest', tenantSlug: 'zest', staffId: 's2', displayName: 'Owner' }];
const tokens = (over: Record<string, unknown> = {}) => ({
  user: { id: 'u1', name: 'Owner' },
  tenants: ONE,
  tenantId: T1,
  accessToken: 'access-1',
  accessTokenExpiresIn: 900,
  refreshToken: 'refresh-token-0000000000000001',
  ...over,
});

const ROLE = { id: 'r1', key: 'super_admin', name: 'Super Admin', color: '#5b45da', isSuperAdmin: true };
const ME = {
  userId: 'u1',
  name: 'Asha Rao',
  email: 'asha@eatinsta.test',
  phone: null,
  grantedAt: '2026-11-30T10:00:00.000Z',
  role: ROLE,
  permissions: ['stores', 'installs', 'keys', 'audit', 'health', 'team', 'settings'],
};

const ok = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ success: true, data }), { status, headers: { 'content-type': 'application/json' } });
const fail = (code: string, message: string, status: number) =>
  new Response(JSON.stringify({ success: false, code, message }), { status, headers: { 'content-type': 'application/json' } });

let calls: { path: string; body: Record<string, unknown> }[];
let answers: Record<string, () => Response>;

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  search = new URLSearchParams();
  pathname = '/installs';
  calls = [];
  answers = {};
  gis.callback = null;
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit = {}) => {
      const path = new URL(url).pathname;
      calls.push({ path, body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {} });
      const answer = answers[path];
      return Promise.resolve(answer ? answer() : ok({}));
    }),
  );
  window.google = {
    accounts: {
      id: {
        initialize: (config) => {
          gis.callback = config.callback;
        },
        renderButton: () => {},
      },
    },
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete window.google;
});

const paths = () => calls.map((c) => c.path);

function renderGate() {
  return renderWithProviders(
    <AppLayout>
      <p>page body</p>
    </AppLayout>,
  );
}

describe('the platform-admin gate', () => {
  it('a platform admin sees the shell with Stores, Installs and Activation keys', async () => {
    tokenStore.save({ accessToken: 'access-1', refreshToken: 'refresh-1' }, T1);
    answers['/v1/platform/me'] = () => ok(ME);
    renderGate();

    expect(await screen.findByText('page body')).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Stores' })).toHaveAttribute('href', '/restaurants');
    expect(within(nav).getByRole('link', { name: 'Installs' })).toHaveAttribute('href', '/installs');
    expect(within(nav).getByRole('link', { name: 'Activation keys' })).toHaveAttribute('href', '/keys');
    expect(within(nav).getByRole('link', { name: 'Admin User' })).toHaveAttribute('href', '/admin-users');
    // The rail's foot is the signed-in admin.
    expect(screen.getByText('Asha Rao')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Switch business' })).toBeNull();
  });

  it('a role sees only the sections it opens, and is taken to the first one from any other', async () => {
    tokenStore.save({ accessToken: 'access-1', refreshToken: 'refresh-1' }, T1);
    answers['/v1/platform/me'] = () => ok({ ...ME, role: { ...ROLE, key: 'support', isSuperAdmin: false }, permissions: ['keys', 'audit'] });
    renderGate(); // on /installs, which this role does not open

    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['Activation keys', 'Admin Activity', 'Audit Logs']);
    expect(screen.queryByText('page body')).toBeNull();
    expect(screen.getByText(/have access to this section/)).toBeInTheDocument();
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/keys'));
  });

  it('a signed-in non-admin sees "This account is not an Eatinsta admin" and can sign out', async () => {
    tokenStore.save({ accessToken: 'access-1', refreshToken: 'refresh-1' }, T1);
    answers['/v1/platform/me'] = () => fail('FORBIDDEN', 'This account is not an Eatinsta admin', 403);
    const user = userEvent.setup();
    renderGate();

    expect(await screen.findByText('This account is not an Eatinsta admin')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    // Nothing behind the gate renders: no page, no navigation.
    expect(screen.queryByText('page body')).toBeNull();
    expect(screen.queryByRole('navigation')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/login'));
    expect(paths()).toContain('/v1/auth/logout');
    expect(tokenStore.access).toBeNull();
    expect(window.sessionStorage.getItem('eia.refreshToken')).toBeNull();
  });

  it('a failure other than a refusal offers a retry, never the page', async () => {
    tokenStore.save({ accessToken: 'access-1', refreshToken: 'refresh-1' }, T1);
    answers['/v1/platform/me'] = () => fail('INTERNAL', 'Database is down', 500);
    renderGate();

    expect(await screen.findByRole('button', { name: 'Try again' }, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByText('page body')).toBeNull();
    expect(screen.queryByText('This account is not an Eatinsta admin')).toBeNull();
  });
});

describe('sign-in', () => {
  it('offers Google and nothing else: no code, no email, no password, no sign-up', async () => {
    render(<AuthScreen />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Eatinsta admin');
    expect(screen.getByText('Sign in to manage keys and installs')).toBeInTheDocument();
    // The one way in is live.
    await waitFor(() => expect(gis.callback).not.toBeNull());

    // No one-time code, no email and password, so no method tabs either.
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Email' })).toBeNull();
    expect(screen.queryByLabelText('Mobile number')).toBeNull();
    expect(screen.queryByRole('group', { name: 'One-time code' })).toBeNull();
    expect(screen.queryByLabelText(/password/i)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
    // No sign-up anywhere, and nothing to continue "or" with.
    expect(document.querySelector('a[href*="signup"]')).toBeNull();
    expect(screen.queryByText('or continue with')).toBeNull();
    expect(document.body.textContent).not.toMatch(/one-time|\bOTP\b|\bSMS\b|mobile number|password/i);
  });

  it('a Google account with no Eatinsta account is told so, with nothing created (O2-R7)', async () => {
    render(<AuthScreen />);
    await waitFor(() => expect(gis.callback).not.toBeNull());

    // `signInOnly: true` is what makes the server create nothing: a Google
    // account nobody has added is 404 NO_ACCOUNT, and the card says so.
    answers['/v1/auth/google'] = () => fail('NO_ACCOUNT', 'Not found', 404);
    await act(async () => gis.callback!({ credential: 'g'.repeat(120) }));

    expect(await screen.findByText(NO_ACCOUNT_FOR_GOOGLE)).toBeInTheDocument();
    expect(calls).toEqual([{ path: '/v1/auth/google', body: { idToken: 'g'.repeat(120), signInOnly: true } }]);
    expect(replace).not.toHaveBeenCalled();
    expect(tokenStore.access).toBeNull();
  });

  it('an existing account that is not an admin signs in and lands on the not-an-admin state', async () => {
    const { unmount } = render(<AuthScreen />);
    await waitFor(() => expect(gis.callback).not.toBeNull());

    answers['/v1/auth/google'] = () => ok(tokens({ accessToken: 'access-google' }));
    await act(async () => gis.callback!({ credential: 'g'.repeat(120) }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/installs'));
    expect(tokenStore.access).toBe('access-google');
    unmount();

    answers['/v1/platform/me'] = () => fail('FORBIDDEN', 'This account is not an Eatinsta admin', 403);
    renderGate();
    expect(await screen.findByText('This account is not an Eatinsta admin')).toBeInTheDocument();
    expect(screen.queryByText('page body')).toBeNull();
  });

  // The button showed `err.message`, which for a 5xx is the SERVER's sentence
  // (the websites' security review, finding 8).
  it("a Google exchange that crashes the server says our own sentence, not the server's", async () => {
    render(<AuthScreen />);
    answers['/v1/auth/google'] = () => fail('INTERNAL', 'TypeError: cannot read sub of undefined at verifyIdToken', 500);
    await waitFor(() => expect(gis.callback).not.toBeNull());
    await act(async () => gis.callback!({ credential: 'g'.repeat(120) }));

    expect(await screen.findByText(GOOGLE_SIGN_IN_FAILED)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('TypeError');
    expect(document.body.textContent).not.toContain('verifyIdToken');
    expect(tokenStore.access).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });

  it('an account with several businesses is given an access token for the first one', async () => {
    search = new URLSearchParams('next=/keys');
    render(<AuthScreen />);
    await waitFor(() => expect(gis.callback).not.toBeNull());

    answers['/v1/auth/google'] = () => ok(tokens({ tenants: TWO, tenantId: null, accessToken: null }));
    answers['/v1/auth/refresh'] = () =>
      ok(tokens({ tenants: TWO, tenantId: T1, accessToken: 'access-first', refreshToken: 'refresh-token-0000000000000002' }));
    await act(async () => gis.callback!({ credential: 'g'.repeat(120) }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/keys'));
    // The refresh that picks the business comes before anything else.
    expect(paths()).toEqual(['/v1/auth/google', '/v1/auth/refresh']);
    expect(calls[1]!.body).toEqual({ refreshToken: 'refresh-token-0000000000000001', tenantId: T1 });
    expect(tokenStore.access).toBe('access-first');
    expect(tokenStore.tenantId).toBe(T1);
  });

  it('an account with no business is told so and stays on sign-in', async () => {
    render(<AuthScreen />);
    await waitFor(() => expect(gis.callback).not.toBeNull());

    answers['/v1/auth/google'] = () => ok(tokens({ tenants: [], tenantId: null, accessToken: null }));
    await act(async () => gis.callback!({ credential: 'g'.repeat(120) }));

    expect(await screen.findByText(/no business on this server/i)).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
    expect(tokenStore.access).toBeNull();
  });

  it('authApi has Google, sign-out and me, and no other way in (O2-R1)', () => {
    expect(Object.keys(authApi).sort()).toEqual(['google', 'logout', 'me']);
    for (const gone of ['otpStart', 'otpVerify', 'signup', 'phoneSignup', 'login', 'googleSignIn']) {
      expect(gone in authApi).toBe(false);
    }
  });

  it('names no sign-in route but Google, logout, me and refresh (O2-R1)', () => {
    const found = sources().flatMap((file) =>
      (readFileSync(file, 'utf8').match(/\/v1\/auth[a-z/-]*/g) ?? [])
        .filter((route) => !AUTH_ROUTES.includes(route))
        .map((route) => `${path.relative(repoRoot, file)}: ${route}`),
    );
    expect(found).toEqual([]);
  });

  // Admin Management invites an admin by mobile number and pos-backend still
  // keys that invite on a phone (`POST /v1/platform/admins/invite`), so its
  // dialog still says a number out loud. Nobody signs in with a number any more
  // (O2-R1), so that invite wants moving to the Google account — a pos-backend
  // change, not this site's. Named here, not skipped quietly, so it cannot be
  // forgotten; everything else must be clean.
  const OPEN_FOR_ADMIN_MANAGEMENT = ['src/components/admin/add-admin-dialog.tsx'];

  it('no code of the one-time-code path is left, named or imported (G3)', () => {
    // Comment lines are skipped: a comment that says there is no one-time code
    // any more is the point, not a leftover.
    const code = (file: string) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .filter((l) => !/^\s*(\/\/|\/?\*)/.test(l))
        .join('\n');
    const found = sources()
      .filter((file) => /\botp\b|one-time code|\bSMS\b|live-challenge|hooks\/countdown|email-panel/i.test(code(file)))
      .map((file) => path.relative(repoRoot, file))
      .filter((file) => !OPEN_FOR_ADMIN_MANAGEMENT.includes(file));
    expect(found).toEqual([]);
  });
});

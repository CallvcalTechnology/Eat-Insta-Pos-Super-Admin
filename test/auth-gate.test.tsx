// Sign-in and the platform-admin gate: only a platform admin reaches the shell,
// the admin offers no way to sign up, and a multi-business account still gets
// a usable session.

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
import { GOOGLE_SIGN_IN_FAILED } from '@/components/auth/google-button';
import { tokenStore } from '@/lib/api/client';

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
  it('the admin shows no sign-up form or link; a new Google account lands on the not-an-admin state', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<AuthScreen />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Eatinsta admin');
    expect(screen.getByText('Sign in to manage keys and installs')).toBeInTheDocument();
    expect(document.querySelector('a[href="/signup"]')).toBeNull();
    expect(screen.queryByText(/create an account/i)).toBeNull();
    expect(screen.queryByText(/creates your account/i)).toBeNull();
    await user.click(screen.getByRole('tab', { name: 'Email' }));
    expect(screen.queryByLabelText('Full name')).toBeNull();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();

    // Google creates an account server-side for a new Google user (201). The
    // admin does not onboard it: it goes where any sign-in goes.
    answers['/v1/auth/google'] = () => ok({ ...tokens({ accessToken: 'access-google' }), isNewUser: true }, 201);
    await waitFor(() => expect(gis.callback).not.toBeNull());
    await act(async () => gis.callback!({ credential: 'g'.repeat(120) }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/installs'));
    expect(replace).not.toHaveBeenCalledWith('/onboarding');
    expect(tokenStore.access).toBe('access-google');
    unmount();

    answers['/v1/platform/me'] = () => fail('FORBIDDEN', 'This account is not an Eatinsta admin', 403);
    renderGate();
    expect(await screen.findByText('This account is not an Eatinsta admin')).toBeInTheDocument();
    expect(screen.queryByText('page body')).toBeNull();
  });

  it('a number with no account is told so, and sign-up is never called', async () => {
    const user = userEvent.setup();
    render(<AuthScreen />);
    expect(screen.getByText('A 6-digit code arrives by SMS.')).toBeInTheDocument();

    answers['/v1/auth/otp/start'] = () =>
      ok({ challengeId: '3f1a6b8e-0000-4000-8000-000000000001', phoneMasked: '•••• 10', expiresInSeconds: 300, resendInSeconds: 30 });
    await user.type(screen.getByLabelText('Mobile number'), '9876543210');
    await user.click(screen.getByRole('button', { name: 'Send OTP' }));
    await waitFor(() => expect(screen.getByRole('group', { name: 'One-time code' })).toBeInTheDocument());

    answers['/v1/auth/otp/verify'] = () =>
      ok({ isNewUser: true, phone: '+919876543210', signupToken: 'signup-token-abc', needs: ['name'] });
    await user.click(screen.getAllByRole('textbox')[0]!);
    await user.paste('428913');

    expect(await screen.findByText('No Eatinsta admin account for this number.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Full name')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Create account' })).toBeNull();
    expect(paths().some((p) => p.includes('/signup'))).toBe(false);
    expect(replace).not.toHaveBeenCalled();
    expect(tokenStore.access).toBeNull();
  });

  it('an account with several businesses is given an access token for the first one', async () => {
    search = new URLSearchParams('next=/keys');
    const user = userEvent.setup();
    render(<AuthScreen />);
    await user.click(screen.getByRole('tab', { name: 'Email' }));

    answers['/v1/auth/login'] = () => ok(tokens({ tenants: TWO, tenantId: null, accessToken: null }));
    answers['/v1/auth/refresh'] = () =>
      ok(tokens({ tenants: TWO, tenantId: T1, accessToken: 'access-first', refreshToken: 'refresh-token-0000000000000002' }));
    await user.type(screen.getByLabelText('Email', { selector: 'input' }), 'consultant@demo.test');
    await user.type(screen.getByLabelText('Password'), 'demo-pass-2026');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/keys'));
    // The refresh that picks the business comes before anything else.
    expect(paths()).toEqual(['/v1/auth/login', '/v1/auth/refresh']);
    expect(calls[1]!.body).toEqual({ refreshToken: 'refresh-token-0000000000000001', tenantId: T1 });
    expect(tokenStore.access).toBe('access-first');
    expect(tokenStore.tenantId).toBe(T1);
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

  it('an account with no business is told so and stays on sign-in', async () => {
    const user = userEvent.setup();
    render(<AuthScreen />);
    await user.click(screen.getByRole('tab', { name: 'Email' }));

    answers['/v1/auth/login'] = () => ok(tokens({ tenants: [], tenantId: null, accessToken: null }));
    await user.type(screen.getByLabelText('Email', { selector: 'input' }), 'nobody@demo.test');
    await user.type(screen.getByLabelText('Password'), 'demo-pass-2026');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText(/no business on this server/i)).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
    expect(tokenStore.access).toBeNull();
  });
});

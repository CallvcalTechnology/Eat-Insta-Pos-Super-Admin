// Passkeys (pos-backend D93): signing in, adding one in Admin Settings, and confirming a protected change
// with one in place of the emailed code. The browser's own prompt is stubbed; the server checks it for real
// in pos-backend's api-passkeys.test.ts.

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const browser = vi.hoisted(() => ({
  startAuthentication: vi.fn(),
  startRegistration: vi.fn(),
  supported: true,
}));
vi.mock('@simplewebauthn/browser', async (original) => ({
  ...(await original<typeof import('@simplewebauthn/browser')>()),
  startAuthentication: browser.startAuthentication,
  startRegistration: browser.startRegistration,
  browserSupportsWebAuthn: () => browser.supported,
}));

import { PasskeysPanel } from '@/components/admin/passkeys-panel';
import { ConfirmCodeHost } from '@/components/auth/confirm-code-dialog';
import { PasskeyButton } from '@/components/auth/passkey-button';
import { api, tokenStore } from '@/lib/api/client';
import { jsonErr, jsonOk, renderWithProviders } from './utils';

const SIGNED = { id: 'cred-1', rawId: 'cred-1', type: 'public-key', response: {}, clientExtensionResults: {} };
const PROMPT = { challengeId: 'ch-1', options: { challenge: 'abc' } };
const MINE = { id: 'p1', name: 'Chrome · macOS', createdAt: '2026-12-29T05:00:00.000Z', lastUsedAt: null };
const cancelled = () => Object.assign(new Error('The operation was not allowed'), { name: 'NotAllowedError' });

type Call = { path: string; method: string; headers: Record<string, string>; body: unknown };
let calls: Call[];
const seen = (path: string) => calls.filter((c) => c.path === path);

function stub(answer: (c: Call) => Response) {
  calls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const call: Call = {
        path: new URL(url).pathname,
        method: init.method ?? 'GET',
        headers: (init.headers ?? {}) as Record<string, string>,
        body: init.body ? JSON.parse(String(init.body)) : null,
      };
      calls.push(call);
      return answer(call);
    }),
  );
}

beforeEach(() => {
  tokenStore.save({ accessToken: 'access-1' }, null);
  browser.supported = true;
  browser.startAuthentication.mockReset().mockResolvedValue(SIGNED);
  browser.startRegistration.mockReset().mockResolvedValue(SIGNED);
});
afterEach(() => vi.unstubAllGlobals());

describe('confirming a protected change', () => {
  const server = (passkeys: unknown[]) => (c: Call) => {
    if (c.path === '/v1/platform/passkeys') return jsonOk({ allowed: true, passkeys });
    if (c.path === '/v1/platform/passkeys/confirm-options') return jsonOk(PROMPT);
    if (c.path === '/v1/platform/confirm-code') return jsonOk({ sentTo: 'ca***@gmail.com', expiresInSeconds: 600, resendAfterSeconds: 30 });
    if (c.headers['x-confirm-passkey'] || c.headers['x-confirm-code'] === '123456') return jsonOk({ saved: true });
    return jsonErr('CONFIRM_CODE_REQUIRED', 'Confirm this change with the code we email you', 403);
  };

  it('uses the passkey, and sends no email', async () => {
    stub(server([MINE]));
    render(<ConfirmCodeHost />);
    let result: unknown;
    const save = api.put('/v1/platform/payment-mode', { storePaymentMode: 'OFF' }).then((r) => (result = r));
    fireEvent.click(await screen.findByRole('button', { name: 'Use passkey' }));
    await act(() => save);
    expect(result).toEqual({ saved: true });
    const sent = seen('/v1/platform/payment-mode')[1]!;
    const proof = sent.headers['x-confirm-passkey']!;
    expect(proof).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(JSON.parse(Buffer.from(proof, 'base64url').toString())).toEqual({ challengeId: 'ch-1', response: SIGNED });
    expect(sent.body).toEqual({ storePaymentMode: 'OFF' });
    expect(seen('/v1/platform/confirm-code')).toHaveLength(0);
  });

  it('a cancelled prompt keeps the dialog open, and the emailed code still works', async () => {
    stub(server([MINE]));
    browser.startAuthentication.mockRejectedValue(cancelled());
    render(<ConfirmCodeHost />);
    let result: unknown;
    const save = api.put('/v1/platform/payment-mode', {}).then((r) => (result = r));
    fireEvent.click(await screen.findByRole('button', { name: 'Use passkey' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('cancelled or took too long');
    fireEvent.click(screen.getByRole('button', { name: 'Email me a code instead' }));
    expect(await screen.findByText(/ca\*\*\*@gmail\.com/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and save' }));
    await act(() => save);
    expect(result).toEqual({ saved: true });
  });

  it('with no passkey, the code is emailed at once, as before', async () => {
    stub(server([]));
    render(<ConfirmCodeHost />);
    void api.put('/v1/platform/payment-mode', {}).catch(() => undefined);
    expect(await screen.findByLabelText('Code')).toBeTruthy();
    await waitFor(() => expect(seen('/v1/platform/confirm-code')).toHaveLength(1));
  });
});

describe('Admin Settings → Security → Passkeys', () => {
  it('shows nothing to an account the server does not allow', async () => {
    stub(() => jsonOk({ allowed: false, passkeys: [] }));
    renderWithProviders(<PasskeysPanel />);
    await waitFor(() => expect(seen('/v1/platform/passkeys')).toHaveLength(1));
    await act(async () => {});
    expect(screen.queryByText('Passkeys')).toBeNull();
  });

  it('adds one, then lists it', async () => {
    let have: unknown[] = [];
    stub((c) => {
      if (c.path === '/v1/platform/passkeys/options') return jsonOk(PROMPT);
      if (c.path === '/v1/platform/passkeys' && c.method === 'POST') {
        have = [MINE];
        return jsonOk(MINE);
      }
      return jsonOk({ allowed: true, passkeys: have });
    });
    renderWithProviders(<PasskeysPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Add a passkey' }));
    expect(await screen.findByText('Chrome · macOS')).toBeTruthy();
    expect(calls.find((c) => c.method === 'POST' && c.path === '/v1/platform/passkeys')!.body).toMatchObject({ challengeId: 'ch-1', response: SIGNED });
  });

  it('removes one after asking', async () => {
    let have: unknown[] = [MINE];
    stub((c) => {
      if (c.method === 'DELETE') have = [];
      return jsonOk(c.method === 'DELETE' ? { removed: true } : { allowed: true, passkeys: have });
    });
    renderWithProviders(<PasskeysPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Chrome · macOS' }));
    expect(seen('/v1/platform/passkeys/p1')).toHaveLength(0);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(await screen.findByText(/No passkey yet/)).toBeTruthy();
  });
});

describe('signing in with a passkey', () => {
  it('hands the session on', async () => {
    const session = { tenants: [], tenantId: 't1', accessToken: 'a' };
    stub((c) => jsonOk(c.path === '/v1/auth/passkey' ? session : PROMPT));
    const finish = vi.fn();
    render(<PasskeyButton finish={finish} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with a passkey' }));
    await waitFor(() => expect(finish).toHaveBeenCalledWith(session));
    // The answer sets the session cookie, as Google's does.
    expect(seen('/v1/auth/passkey')[0]!.headers['x-session-cookie']).toBe('1');
  });

  it('says why it did not work, and is not offered where there are no passkeys', async () => {
    stub((c) => (c.path === '/v1/auth/passkey' ? jsonErr('INVALID_CREDENTIALS', 'That passkey was not accepted — sign in with Google', 401) : jsonOk(PROMPT)));
    const finish = vi.fn();
    const { unmount } = render(<PasskeyButton finish={finish} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with a passkey' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('sign in with Google');
    expect(finish).not.toHaveBeenCalled();
    unmount();
    browser.supported = false;
    render(<PasskeyButton finish={finish} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

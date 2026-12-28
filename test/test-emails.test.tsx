// Admin Settings → Test emails (pos-backend D83): addresses with a fixed sign-in code and no mail.

import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonOk, renderWithProviders } from './utils';
import SettingsPage from '@/app/(app)/settings/page';
import { ConfirmCodeHost } from '@/components/auth/confirm-code-dialog';
import { ShellContext } from '@/components/shell/shell-context';
import type { PlatformMe, TestEmail } from '@/lib/api/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/settings',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

const LIST = '/v1/platform/test-emails';
const row = (over: Partial<TestEmail> = {}): TestEmail => ({
  id: 't1',
  email: 'review@example.com',
  code: '246810',
  note: 'Apple review',
  lockedUntil: null,
  lastUsedAt: null,
  hasAccount: false,
  createdAt: '2026-12-25T10:00:00.000Z',
  updatedAt: '2026-12-25T10:00:00.000Z',
  ...over,
});
const me = (key: string): PlatformMe => ({
  userId: 'me',
  name: 'Me',
  email: null,
  grantedAt: '2026-11-30T10:00:00.000Z',
  role: { id: 'r', key, name: 'Role', color: '#5b45da', isSuperAdmin: key === 'super_admin' },
  permissions: ['settings'],
});

let calls: Array<{ method: string; path: string; body: unknown }>;
let answers: Record<string, (init: RequestInit) => Response | Promise<Response>>;

beforeEach(() => {
  calls = [];
  answers = { 'GET /v1/platform/me': () => jsonOk(me('super_admin')), [`GET ${LIST}`]: () => jsonOk([row()]) };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit = {}) => {
      const { pathname } = new URL(url);
      const method = init.method ?? 'GET';
      calls.push({ method, path: pathname, body: init.body ? JSON.parse(String(init.body)) : undefined });
      return Promise.resolve((answers[`${method} ${pathname}`] ?? (() => jsonOk({})))(init));
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const sent = (method: string, path: string) => calls.filter((c) => c.method === method && c.path === path);
const open = async (role = 'super_admin') => {
  const user = userEvent.setup();
  renderWithProviders(
    <ShellContext.Provider value={{ me: me(role), openPalette: vi.fn(), signOut: async () => {} }}>
      <SettingsPage />
      <ConfirmCodeHost />
    </ShellContext.Provider>,
  );
  await user.click(await screen.findByRole('tab', { name: 'Test emails' }));
  return user;
};

describe('Admin Settings · Test emails', () => {
  it('lists each address with its code and note', async () => {
    await open();
    const cell = await screen.findByText('review@example.com');
    const tr = cell.closest('tr') as HTMLElement;
    expect(within(tr).getByText('Active')).toBeInTheDocument();
    expect(within(tr).getByText('Apple review')).toBeInTheDocument();
    expect(within(tr).getByText('No account yet')).toBeInTheDocument();
  });

  it('keeps a code hidden until asked for, and copies it', async () => {
    const user = await open();
    expect(await screen.findByText('••••••')).toBeInTheDocument();
    expect(screen.queryByText('246810')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Copy the code of review@example.com' }));
    expect(await navigator.clipboard.readText()).toBe('246810');
    await user.click(screen.getByRole('button', { name: 'Show the code of review@example.com' }));
    expect(screen.getByText('246810')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hide the code of review@example.com' }));
    expect(screen.queryByText('246810')).toBeNull();
  });

  it('shows a locked address, and a code that must be set again', async () => {
    answers[`GET ${LIST}`] = () =>
      jsonOk([row({ lockedUntil: '2026-12-25T10:15:00.000Z', hasAccount: true }), row({ id: 't2', email: 'old@example.com', code: null })]);
    await open();
    const locked = (await screen.findByText('review@example.com')).closest('tr') as HTMLElement;
    expect(within(locked).getByText(/^Locked until /)).toBeInTheDocument();
    expect(within(locked).getByText('Has account')).toBeInTheDocument();
    expect(within(locked).queryByText('Active')).toBeNull();
    const unreadable = screen.getByText('old@example.com').closest('tr') as HTMLElement;
    expect(within(unreadable).getByText('Set the code again')).toBeInTheDocument();
    expect(within(unreadable).queryByText('Active')).toBeNull();
  });

  it('says what a test email is when there is none', async () => {
    answers[`GET ${LIST}`] = () => jsonOk([]);
    await open();
    expect(await screen.findByText(/signs in with a fixed code you set here/)).toBeInTheDocument();
  });

  it('adds through the emailed confirm code, then lists the new address', async () => {
    const saved = row({ id: 't2', email: 'play@example.com', code: '123456', note: null });
    const confirmHeaders: Array<string | null> = [];
    answers[`POST ${LIST}`] = (init) => {
      const code = new Headers(init.headers).get('x-confirm-code');
      confirmHeaders.push(code);
      if (!code) {
        return new Response(JSON.stringify({ success: false, code: 'CONFIRM_CODE_REQUIRED', message: 'Enter the code' }), {
          status: 403,
          headers: { 'content-type': 'application/json' },
        });
      }
      answers[`GET ${LIST}`] = () => jsonOk([saved, row()]);
      return jsonOk(saved);
    };
    answers['POST /v1/platform/confirm-code'] = () => jsonOk({ sentTo: 'm***@example.com', expiresInSeconds: 600, resendAfterSeconds: 60 });
    const user = await open();
    await user.click(await screen.findByRole('button', { name: 'Add test email' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Email/), 'play@example.com');
    await user.type(within(dialog).getByLabelText(/Code/), '123456');
    await user.click(within(dialog).getByRole('button', { name: 'Add test email' }));

    const confirm = await screen.findByRole('dialog', { name: 'Enter the code we emailed you' });
    await user.type(within(confirm).getByLabelText(/Code/), '654321');
    await user.click(within(confirm).getByRole('button', { name: 'Confirm and save' }));

    expect(await screen.findByText('play@example.com')).toBeInTheDocument();
    expect(confirmHeaders).toEqual([null, '654321']);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('adds an address with its code; the server\'s field error shows under the field', async () => {
    answers[`POST ${LIST}`] = () =>
      new Response(
        JSON.stringify({ success: false, code: 'CONFLICT', message: 'This address already has an Eatinsta account', details: { field: 'email' } }),
        { status: 409, headers: { 'content-type': 'application/json' } },
      );
    const user = await open();
    await user.click(await screen.findByRole('button', { name: 'Add test email' }));
    const dialog = await screen.findByRole('dialog');
    const add = within(dialog).getByRole('button', { name: 'Add test email' });
    await user.type(within(dialog).getByLabelText(/Email/), 'play@example.com');
    await user.type(within(dialog).getByLabelText(/Code/), '12ab34');
    // Digits only, and 6 of them.
    expect(add).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/Code/), '56');
    await user.click(add);
    expect(sent('POST', LIST)[0]?.body).toEqual({ email: 'play@example.com', code: '123456', note: null });
    expect(await within(dialog).findByText('This address already has an Eatinsta account')).toBeInTheDocument();
  });

  it('changes only the code, and removes after asking', async () => {
    const user = await open();
    await user.click(await screen.findByRole('button', { name: 'Change review@example.com' }));
    const dialog = await screen.findByRole('dialog');
    const code = within(dialog).getByLabelText(/New code/);
    // The saved code is not shown; the same code can be set again, which unlocks the address.
    expect(code).toHaveValue('');
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled();
    await user.type(code, '246810');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(sent('PATCH', `${LIST}/t1`)[0]?.body).toEqual({ code: '246810' });

    await user.click(screen.getByRole('button', { name: 'Remove review@example.com' }));
    await user.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(sent('DELETE', `${LIST}/t1`)).toHaveLength(1);
  });

  it('changes only the note, and leaves the code alone', async () => {
    const user = await open();
    await user.click(await screen.findByRole('button', { name: 'Change review@example.com' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Note/), ' 2');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(sent('PATCH', `${LIST}/t1`)[0]?.body).toEqual({ note: 'Apple review 2' });
  });

  it('a read-only admin sees the list but cannot change it', async () => {
    await open('read_only');
    expect(await screen.findByText('review@example.com')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add test email' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove review@example.com' })).toBeNull();
  });
});

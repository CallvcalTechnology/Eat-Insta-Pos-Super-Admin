// Admin Settings → Test emails (pos-backend D83): addresses with a fixed sign-in code and no mail.

import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonOk, renderWithProviders } from './utils';
import SettingsPage from '@/app/(app)/settings/page';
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
let answers: Record<string, () => Response | Promise<Response>>;

beforeEach(() => {
  calls = [];
  answers = { 'GET /v1/platform/me': () => jsonOk(me('super_admin')), [`GET ${LIST}`]: () => jsonOk([row()]) };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit = {}) => {
      const { pathname } = new URL(url);
      const method = init.method ?? 'GET';
      calls.push({ method, path: pathname, body: init.body ? JSON.parse(String(init.body)) : undefined });
      return Promise.resolve((answers[`${method} ${pathname}`] ?? (() => jsonOk({})))());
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
    expect(within(tr).getByText('246810')).toBeInTheDocument();
    expect(within(tr).getByText('Apple review')).toBeInTheDocument();
    expect(within(tr).getByText('No account yet')).toBeInTheDocument();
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
    const code = within(dialog).getByLabelText(/Code/);
    await user.clear(code);
    await user.type(code, '999999');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(sent('PATCH', `${LIST}/t1`)[0]?.body).toEqual({ code: '999999' });

    await user.click(screen.getByRole('button', { name: 'Remove review@example.com' }));
    await user.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(sent('DELETE', `${LIST}/t1`)).toHaveLength(1);
  });

  it('a read-only admin sees the list but cannot change it', async () => {
    await open('read_only');
    expect(await screen.findByText('review@example.com')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add test email' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove review@example.com' })).toBeNull();
  });
});

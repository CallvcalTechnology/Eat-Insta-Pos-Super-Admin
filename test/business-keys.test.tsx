// Every business has its own activation key and its own plan (pos-backend D81): Create business, a
// business's Activation key and Subscription tabs, a user's businesses, and giving a plan to one of them.

import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonOk, makeClient, pickOption, renderWithProviders } from './utils';
import BusinessPage from '@/app/(app)/businesses/[id]/page';
import BusinessesPage from '@/app/(app)/businesses/page';
import KeyPage from '@/app/(app)/keys/[id]/page';
import PaymentPage from '@/app/(app)/payments/[id]/page';
import PaymentsPage from '@/app/(app)/payments/page';
import SubscriptionsPage from '@/app/(app)/subscriptions/page';
import UserPage from '@/app/(app)/users/[id]/page';
import { InstallsTable } from '@/components/installs/installs-table';
import { ShellContext } from '@/components/shell/shell-context';
import { AccountPlan } from '@/components/subscriptions/account-plan';
import { actionText } from '@/lib/admin-actions';
import type { AdminCapability, InstallSummary, PlatformMe } from '@/lib/api/types';
import { appDetail, appSummary, keySummary, shownKey } from './business-fixtures';

const push = vi.fn();
let search = new URLSearchParams();
let pathname = '/businesses';
let params: { id: string } = { id: 'a1' };
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push }),
  usePathname: () => pathname,
  useSearchParams: () => search,
  useParams: () => params,
}));

const paged = (items: unknown[]) => ({ items, total: items.length, page: 1, limit: 50 });
const type = (id: string, code: string, name: string, over: object = {}) => ({ id, code, name, sortOrder: 1, isActive: true, brands: 0, createdAt: '2026-11-01T10:00:00.000Z', inApp: true, ...over });
const TYPES = {
  categories: [
    { ...type('c1', 'SWEETS', 'Bakery & Sweets'), types: [type('t1', 'SWEET_SHOP', 'Sweet Shop'), type('t2', 'BAKERY', 'Bakery', { isActive: false }), type('t3', 'PHARMACY', 'Pharmacy', { inApp: false })] },
  ],
};
const access = (tier: string, offlineForLife = false) => ({ tier, offlineForLife, cloudUntil: null, unpaidLocks: ['REPORTS'] });
const NOTHING = { lifetime: false, cloudUntil: null };
const FOR_LIFE = { lifetime: true, cloudUntil: null };
const REF = { id: 'a1', name: 'Cafe Nila', businessKey: 'EB-7K2M-9QXA' };
const OTHER = { id: 'a9', name: 'Nila Express', businessKey: 'EB-0000-0009' };
const period = (over: object = {}) => ({
  id: 'per1', paymentId: 'p1', planName: 'One-time payment', provider: 'RAZORPAY', startsAt: '2026-12-01T06:30:00.000Z', endsAt: null, lifetime: true, revokedAt: null, revokedReason: null,
  originalEndsAt: null, state: 'RUNNING', business: REF, ...over,
});
const payment = (over: object = {}) => ({
  id: 'p1', planName: 'One-time payment', period: 'LIFETIME', amountMinor: 400_000, currency: 'INR', status: 'PAID', provider: 'RAZORPAY', razorpayOrderId: 'order_1', razorpayPaymentId: 'pay_1',
  storeTransactionId: null, paidAt: '2026-12-01T06:30:00.000Z', refundedAt: null, createdAt: '2026-12-01T06:29:00.000Z', adminNote: null, recordedByName: null, playReport: null,
  user: { id: 'u3', name: 'Nila Iyer', email: 'nila@cafe.test' }, business: REF, ...over,
});
const plans = (over: object = {}) => ({
  user: { id: 'u3', name: 'Nila Iyer', email: 'nila@cafe.test', billing: 'IN_APP', deleted: false },
  access: access('OFFLINE', true),
  lockedPages: [],
  businesses: [{ ...REF, status: 'ACTIVE', notStarted: false, access: access('OFFLINE', true), paid: FOR_LIFE }, { ...OTHER, status: 'ACTIVE', notStarted: true, access: access('FREE'), paid: NOTHING }],
  periods: [period()],
  payments: [payment()],
  ...over,
});
const person = (over: object = {}) => ({
  id: 'u3', name: 'Nila Iyer', email: 'nila@cafe.test', status: 'ACTIVE', statusReason: null, statusChangedAt: null, statusChangedBy: null, isAdmin: false, signsInWith: ['GOOGLE'], businesses: [],
  installs: 1, lastLoginAt: null, signupPlace: null, createdAt: '2026-11-02T10:00:00.000Z', origin: 'SELF', billing: 'IN_APP', claimed: true, keyShortName: 'EIK-008J', keyCount: 1,
  key: shownKey(), subscription: { planName: null, endsAt: null, status: 'NONE' }, payments: [], waitingKey: null, waitingPlan: null, installList: [], sessions: [], activity: [],
  businessList: [
    { ...REF, kind: 'APP', status: 'ACTIVE', notStarted: false, key: { id: 'k1', shortName: 'EIK-008J' }, plan: { planName: 'One-time payment', endsAt: null, status: 'ACTIVE' }, roles: ['Owner'], membership: 'ACTIVE', since: '2026-11-02T10:00:00.000Z' },
    { ...OTHER, kind: 'APP', status: 'ACTIVE', notStarted: true, key: { id: 'k9', shortName: 'EIK-0009' }, plan: { planName: null, endsAt: null, status: 'NONE' }, roles: ['Owner'], membership: 'ACTIVE', since: '2026-12-02T10:00:00.000Z' },
  ],
  ...over,
});

interface Call { method: string; path: string; query: Record<string, string>; body: unknown }
let calls: Call[];
let answers: Record<string, () => Response>;
beforeEach(() => {
  push.mockReset();
  search = new URLSearchParams();
  pathname = '/businesses';
  params = { id: 'a1' };
  calls = [];
  answers = {
    'GET /v1/platform/businesses': () => jsonOk(paged([appSummary(), appSummary({ id: 'a9', name: 'Nila Express', notStarted: true, ownerVerified: false, devices: 0 })])),
    'GET /v1/platform/businesses/a1': () => jsonOk(appDetail()),
    'GET /v1/platform/business-types': () => jsonOk(TYPES),
    'GET /v1/platform/users': () => jsonOk(paged([person()])),
    'GET /v1/platform/users/u3': () => jsonOk(person()),
    'GET /v1/platform/subscriptions/u3': () => jsonOk(plans()),
    'GET /v1/platform/plans': () => jsonOk([{ id: 'pl1', name: 'One-time payment', kind: 'ONE_TIME' }]),
  };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit = {}) => {
      const u = new URL(url);
      const method = init.method ?? 'GET';
      calls.push({ method, path: u.pathname, query: Object.fromEntries(u.searchParams), body: init.body ? JSON.parse(String(init.body)) : undefined });
      return Promise.resolve((answers[`${method} ${u.pathname}`] ?? (() => jsonOk({})))());
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());
const sent = (method: string, path: string) => calls.filter((c) => c.method === method && c.path === path);

const EVERYTHING: AdminCapability[] = ['businesses', 'users', 'keys', 'subscriptions'];
function show(ui: React.ReactElement, permissions: AdminCapability[] = EVERYTHING, client = makeClient()) {
  const me = {
    userId: 'me', name: 'Me', email: null, grantedAt: '2026-11-30T10:00:00.000Z', role: { id: 'r', key: 'k', name: 'Role', color: '#5b45da', isSuperAdmin: false }, permissions,
  } as PlatformMe;
  return renderWithProviders(<ShellContext.Provider value={{ me, openPalette: vi.fn(), signOut: async () => {} }}>{ui}</ShellContext.Provider>, { client });
}
const card = async (name: string) => (await screen.findByRole('heading', { level: 2, name })).closest('[data-section]') as HTMLElement;

describe('Create business', () => {
  const made = () => jsonOk({ id: 'new1' });

  it('makes one for a user found by name, with its type, and opens it on its key', async () => {
    answers['POST /v1/platform/businesses'] = made;
    const user = userEvent.setup();
    show(<BusinessesPage />);
    await user.click(await screen.findByRole('button', { name: 'Create business' }));
    const drawer = await screen.findByRole('dialog', { name: 'Create business' });
    const create = within(drawer).getByRole('button', { name: 'Create business' });
    expect(create).toBeDisabled();
    await user.type(within(drawer).getByLabelText(/^User/), 'nila');
    await waitFor(() => expect(sent('GET', '/v1/platform/users').at(-1)!.query).toMatchObject({ q: 'nila', status: 'ACTIVE' }));
    await user.click(await within(drawer).findByRole('option', { name: /Nila Iyer/ }));
    await user.type(within(drawer).getByLabelText(/^Business name/), ' Sharma Sweets ');
    // Only the types the app has, and that are switched on.
    await user.click(within(drawer).getByLabelText('Type'));
    expect((await screen.findAllByRole('option')).map((o) => o.textContent)).toEqual(['Sweet ShopBakery & Sweets']);
    await user.click(screen.getByRole('option', { name: /Sweet Shop/ }));
    await user.type(within(drawer).getByLabelText(/^Phone/), '98765 43210');
    await user.type(within(drawer).getByLabelText(/^Note/), 'Met at the fair');
    await user.click(create);
    await waitFor(() => expect(sent('POST', '/v1/platform/businesses')[0]?.body).toEqual({ owner: { userId: 'u3' }, name: 'Sharma Sweets', type: 'SWEET_SHOP', phone: '98765 43210', note: 'Met at the fair' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/businesses/new1?tab=key'));
  });

  it('adds the owner with it, and shows a refusal on its own field', async () => {
    answers['POST /v1/platform/businesses'] = () => new Response(JSON.stringify({ success: false, code: 'CONFLICT', message: 'Already a user', details: { field: 'email', userId: 'u3' } }), { status: 409, headers: { 'content-type': 'application/json' } });
    const user = userEvent.setup();
    show(<BusinessesPage />);
    await user.click(await screen.findByRole('button', { name: 'Create business' }));
    const drawer = await screen.findByRole('dialog', { name: 'Create business' });
    await user.click(within(drawer).getByRole('tab', { name: 'A new owner' }));
    await user.type(within(drawer).getByLabelText(/^Owner's name/), 'Nila Iyer');
    await user.type(within(drawer).getByLabelText(/^Google email/), 'nila@cafe.test');
    await user.type(within(drawer).getByLabelText(/^Business name/), 'Nila Two');
    await user.click(within(drawer).getByRole('button', { name: 'Create business' }));
    expect(await within(drawer).findByText('Already a user')).toBeInTheDocument();
    expect(within(drawer).getByLabelText(/^Google email/)).toHaveAttribute('aria-invalid', 'true');
    expect(sent('POST', '/v1/platform/businesses')[0]!.body).toEqual({ owner: { name: 'Nila Iyer', email: 'nila@cafe.test' }, name: 'Nila Two' });
    expect(push).not.toHaveBeenCalled();
  });

  it('takes a name no longer than the app does', async () => {
    const user = userEvent.setup();
    show(<BusinessesPage />);
    await user.click(await screen.findByRole('button', { name: 'Create business' }));
    const name = within(await screen.findByRole('dialog', { name: 'Create business' })).getByLabelText(/^Business name/);
    await user.click(name);
    await user.paste('S'.repeat(90));
    expect(name).toHaveValue('S'.repeat(80));
  });

  it('is there only for a role that may see users and make keys', async () => {
    for (const permissions of [['businesses'], ['businesses', 'users'], ['businesses', 'keys']] as AdminCapability[][]) {
      const { unmount } = show(<BusinessesPage />, permissions);
      await screen.findByText('Cafe Nila');
      expect(screen.queryByRole('button', { name: 'Create business' }), permissions.join()).toBeNull();
      unmount();
    }
  });

  it('one no phone has started says so, and can be asked for', async () => {
    const user = userEvent.setup();
    show(<BusinessesPage />);
    const row = (await screen.findByText('Nila Express')).closest('tr')!;
    expect(within(row).getByText('Not started')).toBeInTheDocument();
    expect(within(row).queryByText('Active')).toBeNull();
    await user.click(screen.getByRole('button', { name: /^Filters/ }));
    await user.click(within(await screen.findByRole('tablist', { name: 'Status' })).getByRole('tab', { name: 'Not started' }));
    await waitFor(() => expect(sent('GET', '/v1/platform/businesses').at(-1)!.query.status).toBe('NOT_STARTED'));
  });

  it('says under its title, on every tab, that it is not started, suspended or closed', async () => {
    pathname = '/businesses/a1';
    search = new URLSearchParams('tab=key');
    for (const [over, words] of [
      [{ notStarted: true }, 'Not started · Nila Iyer'],
      [{ status: 'SUSPENDED' }, 'Suspended · Nila Iyer'],
      [{ status: 'CLOSED', notStarted: true }, 'Closed · Nila Iyer'],
      [{}, 'Nila Iyer · Mysuru'],
    ] as const) {
      answers['GET /v1/platform/businesses/a1'] = () => jsonOk(appDetail(over));
      const { unmount } = show(<BusinessPage />);
      expect((await screen.findByRole('heading', { level: 1, name: 'Cafe Nila' })).parentElement!.textContent!.replace('Cafe Nila', '')).toMatch(new RegExp(`^${words}`));
      unmount();
    }
  });

  it('an owner nobody signed in as shows with their name, as not verified', async () => {
    answers['GET /v1/platform/businesses'] = () => jsonOk(paged([appSummary({ ownerVerified: false }), appSummary({ id: 'a3', name: 'Signed In' })]));
    show(<BusinessesPage />);
    const row = (await screen.findByText('Cafe Nila')).closest('tr')!;
    expect(row).toHaveTextContent('Nila Iyer');
    expect(within(row).getByText('Not verified')).toBeInTheDocument();
    expect(within(screen.getByText('Signed In').closest('tr')!).queryByText('Not verified')).toBeNull();
  });
});

describe("a business's activation key", () => {
  const A1 = '/v1/platform/businesses/a1';
  beforeEach(() => {
    pathname = '/businesses/a1';
    search = new URLSearchParams('tab=key');
  });

  it('is shared from its own tab, and replaced only with a reason', async () => {
    answers[`POST ${A1}/key/replace`] = () => jsonOk(appDetail({ key: shownKey({ id: 'k2', shortName: 'EIK-0K2N' }), earlierKeys: [keySummary({ status: 'REVOKED', revokedAt: '2026-12-12T09:00:00.000Z', revokedReason: 'Replaced: lost phone' })] }));
    const user = userEvent.setup();
    show(<BusinessPage />);
    expect(await screen.findByRole('img', { name: /QR code/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open in WhatsApp' })).toHaveAttribute('href', expect.stringContaining('wa.me/919844455566'));
    expect(await card('This key')).toHaveTextContent('EIK-008J');
    expect(screen.queryByRole('heading', { name: 'Earlier keys' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Replace key' }));
    const dialog = await screen.findByRole('dialog', { name: 'Replace key' });
    expect(within(dialog).getByRole('button', { name: 'Replace key' })).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/^Why/), 'lost phone');
    answers[`GET ${A1}`] = answers[`POST ${A1}/key/replace`]!;
    await user.click(within(dialog).getByRole('button', { name: 'Replace key' }));
    await waitFor(() => expect(sent('POST', `${A1}/key/replace`)[0]?.body).toEqual({ reason: 'lost phone' }));
    const earlier = await card('Earlier keys');
    for (const text of ['EIK-008J', 'Replaced: lost phone', '12 Dec 2026']) expect(earlier, text).toHaveTextContent(text);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('is deactivated by the same switch as Suspend, which says what stops and what goes on', async () => {
    answers[`POST ${A1}/status`] = () => jsonOk(appSummary({ status: 'SUSPENDED' }));
    const user = userEvent.setup();
    show(<BusinessPage />);
    await user.click(await screen.findByRole('button', { name: 'Deactivate key' }));
    const dialog = await screen.findByRole('dialog');
    for (const text of ['sales upload, daily copy, cloud backup and the AI assistant stop', 'unpaid owners', 'Billing', 'No new phone']) expect(dialog, text).toHaveTextContent(text);
    await user.type(within(dialog).getByLabelText(/^Reason/), 'Unpaid dues');
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate key' }));
    await waitFor(() => expect(sent('POST', `${A1}/status`)[0]?.body).toEqual({ change: 'SUSPEND', reason: 'Unpaid dues' }));
  });

  it('every page that shows it asks again after the switch', async () => {
    answers[`POST ${A1}/status`] = () => jsonOk(appSummary({ status: 'SUSPENDED' }));
    const client = makeClient();
    client.setDefaultOptions({ queries: { gcTime: 60_000, staleTime: 60_000 } });
    const shown = [['businesses', 'detail', 'a1'], ['users', 'detail', 'u3'], ['keys', 'detail', 'k1'], ['installs', 'list', {}], ['account-subscription', 'u3', 'a1'], ['restaurants', 'detail', 'a1'], ['live', {}]];
    for (const key of shown) client.setQueryData(key, key[0] === 'businesses' ? appDetail({ status: 'SUSPENDED' }) : {});
    const user = userEvent.setup();
    show(<BusinessPage />, EVERYTHING, client);
    answers[`GET ${A1}`] = () => jsonOk(appDetail());
    await user.click(await screen.findByRole('button', { name: 'Activate key' }));
    await screen.findByRole('button', { name: 'Deactivate key' });
    for (const key of shown.slice(1)) expect(client.getQueryState(key)?.isInvalidated, String(key[0])).toBe(true);
  });

  it('shows as deactivated while the business is suspended: not shared, and activated again by the same switch', async () => {
    answers[`GET ${A1}`] = () => jsonOk(appDetail({ status: 'SUSPENDED' }));
    answers[`POST ${A1}/status`] = () => jsonOk(appSummary());
    const user = userEvent.setup();
    show(<BusinessPage />);
    expect(await card('This key')).toHaveTextContent('Deactivated');
    expect(screen.queryByRole('img', { name: /QR code/ })).toBeNull();
    expect(screen.getByText('A deactivated key is not shared')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Activate key' }));
    await waitFor(() => expect(sent('POST', `${A1}/status`)[0]?.body).toEqual({ change: 'REACTIVATE' }));
  });

  it('that moved to another business says where, and comes back after a confirm', async () => {
    answers[`GET ${A1}`] = () => jsonOk(appDetail({ key: null, keyMovedTo: { id: 'a9', name: 'Nila Express', at: '2026-12-12T09:00:00.000Z' } }));
    answers[`POST ${A1}/key/bring-back`] = () => jsonOk(appDetail());
    const user = userEvent.setup();
    show(<BusinessPage />);
    expect(await screen.findByText(/Its key moved to/)).toHaveTextContent('Nila Express');
    expect(screen.getByRole('link', { name: 'Nila Express' })).toHaveAttribute('href', '/businesses/a9');
    // The owner may have moved it: then the other one is the shop in use, and the key belongs there.
    expect(screen.getByText(/set this business up again on a new phone/)).toHaveTextContent('leave the key where it is');
    await user.click(screen.getByRole('button', { name: 'Bring back' }));
    const dialog = await screen.findByRole('dialog');
    expect(sent('POST', `${A1}/key/bring-back`)).toHaveLength(0);
    expect(dialog).toHaveTextContent('Nila Express');
    answers[`GET ${A1}`] = () => jsonOk(appDetail());
    await user.click(within(dialog).getByRole('button', { name: 'Bring back' }));
    await waitFor(() => expect(sent('POST', `${A1}/key/bring-back`)).toHaveLength(1));
    expect(await screen.findByRole('img', { name: /QR code/ })).toBeInTheDocument();
  });

  it('with a new key since, only what was paid for it comes back', async () => {
    const moved = { keyMovedTo: { id: 'a9', name: 'Nila Express', at: '2026-12-12T09:00:00.000Z' } };
    answers[`GET ${A1}`] = () => jsonOk(appDetail(moved));
    answers[`POST ${A1}/key/bring-back`] = () => jsonOk(appDetail());
    const user = userEvent.setup();
    show(<BusinessPage />);
    const paid = await card('Paid before its key moved');
    expect(paid).toHaveTextContent('12 Dec 2026');
    expect(within(paid).getByRole('link', { name: 'Nila Express' })).toHaveAttribute('href', '/businesses/a9');
    expect(await card('This key')).toHaveTextContent('EIK-008J');
    await user.click(within(paid).getByRole('button', { name: 'Bring back' }));
    const dialog = await screen.findByRole('dialog', { name: 'Bring the payment back?' });
    expect(dialog).toHaveTextContent('Both keep the key they have.');
    answers[`GET ${A1}`] = () => jsonOk(appDetail());
    await user.click(within(dialog).getByRole('button', { name: 'Bring back' }));
    await waitFor(() => expect(sent('POST', `${A1}/key/bring-back`)).toHaveLength(1));
    expect(await screen.findByText('The payment is back')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Paid before its key moved' })).toBeNull());
  });

  it('a role that may not make keys sees where a payment went, and moves nothing', async () => {
    answers[`GET ${A1}`] = () => jsonOk(appDetail({ key: keySummary(), keyMovedTo: { id: 'a9', name: 'Nila Express', at: null } }));
    show(<BusinessPage />, ['businesses']);
    expect(await card('Paid before its key moved')).toHaveTextContent('Nila Express');
    expect(screen.queryByRole('button', { name: 'Bring back' })).toBeNull();
  });

  it('one that was stopped says so, not that a phone uses it', async () => {
    answers[`GET ${A1}`] = () => jsonOk(appDetail({ key: null, activationKey: { id: 'k1', shortName: 'EIK-008J', status: 'REVOKED' }, earlierKeys: [keySummary({ status: 'REVOKED', revokedAt: '2026-12-12T09:00:00.000Z', revokedReason: 'Payment refunded' })] }));
    show(<BusinessPage />);
    const none = await card('Activation key');
    expect(none).toHaveTextContent('Its key was stopped');
    expect(none).toHaveTextContent('EIK-008J');
    expect(none).not.toHaveTextContent('Its phone uses the key');
    expect(within(none).getByRole('button', { name: 'Make a key' })).toBeInTheDocument();
  });

  it('a business without one gets one with a reason', async () => {
    answers[`GET ${A1}`] = () => jsonOk(appDetail({ key: null }));
    answers[`POST ${A1}/key/replace`] = () => jsonOk(appDetail());
    const user = userEvent.setup();
    show(<BusinessPage />);
    await user.click(await screen.findByRole('button', { name: 'Make a key' }));
    const dialog = await screen.findByRole('dialog', { name: 'Make a key' });
    await user.type(within(dialog).getByLabelText(/^Why/), 'Asked for one');
    await user.click(within(dialog).getByRole('button', { name: 'Make a key' }));
    await waitFor(() => expect(sent('POST', `${A1}/key/replace`)[0]?.body).toEqual({ reason: 'Asked for one' }));
  });

  it('without the keys permission its text is hidden and cannot be replaced; the switch stays', async () => {
    answers[`GET ${A1}`] = () => jsonOk(appDetail({ key: keySummary() }));
    show(<BusinessPage />, ['businesses']);
    expect(await screen.findByText('Key text is hidden')).toBeInTheDocument();
    expect(await card('This key')).toHaveTextContent('EIK-008J');
    expect(screen.queryByRole('button', { name: 'Replace key' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Deactivate key' })).toBeInTheDocument();
  });
});

describe('a deactivated key, wherever it shows', () => {
  const HELD = { id: 'a1', name: 'Cafe Nila', businessKey: 'EB-7K2M-9QXA', held: true, started: true };
  const OWNER = { id: 'u3', name: 'Nila Iyer', email: 'nila@cafe.test' };

  it("its own page says so, leads to its business and does not share it", async () => {
    pathname = '/keys/k1';
    params = { id: 'k1' };
    answers['GET /v1/platform/activation-keys/k1'] = () => jsonOk(shownKey({ business: HELD }));
    show(<KeyPage />);
    const facts = await card('This key');
    expect(within(facts).getByText('Deactivated')).toBeInTheDocument();
    expect(within(facts).getByRole('link', { name: 'Cafe Nila' })).toHaveAttribute('href', '/businesses/a1?tab=key');
    expect(screen.queryByRole('img', { name: /QR code/ })).toBeNull();
    expect(screen.getByText('A deactivated key is not shared')).toBeInTheDocument();
  });

  it('a key that waits for a business says so, and is shared', async () => {
    params = { id: 'k1' };
    answers['GET /v1/platform/activation-keys/k1'] = () => jsonOk(shownKey({ business: null, user: OWNER }));
    show(<KeyPage />);
    expect(await card('This key')).toHaveTextContent('waits for its owner’s next business');
    expect(screen.getByRole('img', { name: /QR code/ })).toBeInTheDocument();
  });

  it('a revoked key waits for nothing, and one with no owner for whoever uses it first', async () => {
    params = { id: 'k1' };
    const at = (over: object) => {
      answers['GET /v1/platform/activation-keys/k1'] = () => jsonOk(shownKey({ business: null, ...over }));
      return show(<KeyPage />);
    };
    const revoked = at({ user: OWNER, status: 'REVOKED', revokedAt: '2026-12-12T09:00:00.000Z', revokedReason: 'Shared by mistake' });
    expect(await card('This key')).not.toHaveTextContent('waits');
    revoked.unmount();
    at({ user: null });
    expect(await card('This key')).toHaveTextContent('None yet: the first store set up with it takes it');
  });

  it('the installs that use it show it', () => {
    const install = (id: string, deactivated: boolean) =>
      ({
        id, key: { id: 'k1', shortName: `EIK-${id}`, status: 'ACTIVE', deactivated }, restaurantId: 'a1', restaurantName: 'Cafe Nila', ownerName: null, ownerPhone: null, verification: 'NONE', verifiedPhone: null, verifiedEmail: null,
        appVersion: '1.0.0', appBuild: 1, deviceModel: 'realme', platform: 'ANDROID', osVersion: '15', device: null, place: null, lastCheckInAt: '2026-12-01T09:00:00.000Z', firstCheckInAt: '2026-12-01T09:00:00.000Z', clockSkewSeconds: 0,
        withdrawnAt: null, erasedAt: null,
      }) as unknown as InstallSummary;
    show(<InstallsTable installs={[install('0001', true), install('0002', false)]} />);
    expect(screen.getByText('EIK-0001').closest('tr')!).toHaveTextContent('Deactivated');
    expect(screen.getByText('EIK-0002').closest('tr')!).not.toHaveTextContent('Deactivated');
  });
});

describe("a business's subscription", () => {
  beforeEach(() => {
    pathname = '/businesses/a1';
    search = new URLSearchParams('tab=subscription');
    answers['GET /v1/platform/subscriptions/u3'] = () => jsonOk(plans({ periods: [], payments: [payment()] }));
  });

  it('is its own, and a plan given there is for it', async () => {
    answers['GET /v1/platform/subscriptions/u3'] = () => jsonOk(plans({ access: access('FREE'), lockedPages: ['REPORTS'], businesses: [{ ...OTHER, status: 'ACTIVE', notStarted: false, access: access('FREE'), paid: NOTHING }, { ...REF, status: 'ACTIVE', notStarted: false, access: access('FREE'), paid: NOTHING }], periods: [], payments: [] }));
    answers['POST /v1/platform/subscriptions/u3/give'] = () => jsonOk(plans());
    const user = userEvent.setup();
    show(<BusinessPage />);
    const now = await card('Plan now');
    expect(sent('GET', '/v1/platform/subscriptions/u3')[0]!.query).toEqual({ business: 'a1' });
    expect(now).toHaveTextContent('Free');
    expect(now).toHaveTextContent('Reports');
    await user.click(within(now).getByRole('button', { name: 'Give a plan' }));
    const dialog = await screen.findByRole('dialog', { name: 'Give a plan' });
    expect(dialog).toHaveTextContent('Cafe Nila');
    expect(within(dialog).queryByLabelText(/^Business/)).toBeNull();
    await user.type(within(dialog).getByLabelText(/^Note/), 'Paid in cash');
    await user.click(await within(dialog).findByRole('button', { name: 'Give plan' }));
    await waitFor(() => expect(sent('POST', '/v1/platform/subscriptions/u3/give')[0]?.body).toEqual({ planId: 'pl1', period: 'LIFETIME', amountMinor: 0, note: 'Paid in cash', businessId: 'a1' }));
  });

  it('while it is suspended it is allowed nothing, and what was paid for it is still said', async () => {
    const suspended = { ...REF, status: 'SUSPENDED', notStarted: false, access: access('FREE'), paid: { lifetime: true, cloudUntil: '2027-06-30T06:30:00.000Z' } };
    answers[`GET /v1/platform/businesses/a1`] = () => jsonOk(appDetail({ status: 'SUSPENDED' }));
    answers['GET /v1/platform/subscriptions/u3'] = () => jsonOk(plans({ access: access('FREE'), lockedPages: ['REPORTS'], businesses: [suspended, { ...OTHER, status: 'ACTIVE', notStarted: false, access: access('FREE'), paid: NOTHING }] }));
    const user = userEvent.setup();
    const page = show(<BusinessPage />);
    const now = await card('Plan now');
    for (const text of ['Free', 'while it is suspended', 'Yes, for life', '30 Jun 2027']) expect(now, text).toHaveTextContent(text);
    // It has it for life already: the server would refuse a second one.
    await user.click(within(now).getByRole('button', { name: 'Give a plan' }));
    expect(await screen.findByText('This business already has it for life')).toBeInTheDocument();
    page.unmount();

    show(<AccountPlan userId="u3" />);
    const row = (await screen.findAllByRole('link', { name: /Cafe Nila/ }))[0]!.closest('tr')!;
    for (const text of ['Suspended', 'Yes, for life', '30 Jun 2027']) expect(row, text).toHaveTextContent(text);
  });

  it('a role without Subscriptions reads the plan only', async () => {
    show(<BusinessPage />, ['businesses']);
    expect(await card('Subscription')).toHaveTextContent('Yearly');
    expect(calls.some((c) => c.path.includes('/subscriptions/'))).toBe(false);
  });

  it('one nobody owns yet has none', async () => {
    answers['GET /v1/platform/businesses/a1'] = () => jsonOk(appDetail({ owner: null, ownerAccount: null, subscription: null }));
    show(<BusinessPage />);
    expect(await card('Subscription')).toHaveTextContent('No owner yet');
  });
});

describe("a user's businesses", () => {
  beforeEach(() => {
    pathname = '/users/u3';
    params = { id: 'u3' };
    search = new URLSearchParams('tab=businesses');
  });

  it('each with its key and its plan; the old key tab opens here', async () => {
    search = new URLSearchParams('tab=key');
    show(<UserPage />);
    const list = await card('Businesses');
    const [first, second] = within(list).getAllByRole('row').slice(1);
    for (const text of ['Cafe Nila', 'EIK-008J', 'One-time payment', 'Active']) expect(first, text).toHaveTextContent(text);
    for (const text of ['Nila Express', 'EIK-0009', 'No plan', 'Not started']) expect(second, text).toHaveTextContent(text);
    expect(within(first!).getByRole('link', { name: 'EIK-008J' })).toHaveAttribute('href', '/businesses/a1?tab=key');
    expect(within(screen.getByRole('navigation', { name: 'User' })).queryByRole('link', { name: 'Activation key' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Key for their next business' })).toBeNull();
  });

  it('a key that waits for their next business is shared here', async () => {
    answers['GET /v1/platform/users/u3'] = () => jsonOk(person({ businessList: [], waitingKey: shownKey({ business: null, label: 'Nila Iyer' }), waitingPlan: { planName: 'One-time payment', endsAt: null, status: 'ACTIVE' } }));
    answers['POST /v1/platform/users/u3/key/replace'] = () => jsonOk(person());
    const user = userEvent.setup();
    show(<UserPage />);
    const waiting = await card('Key for their next business');
    expect(waiting).toHaveTextContent('EIK-008J');
    expect(waiting).toHaveTextContent('One-time payment');
    expect(screen.getByRole('img', { name: /QR code/ })).toBeInTheDocument();
    await user.click(within(waiting).getByRole('button', { name: 'Replace key' }));
    const dialog = await screen.findByRole('dialog', { name: 'Replace key' });
    await user.type(within(dialog).getByLabelText(/^Why/), 'Shared by mistake');
    await user.click(within(dialog).getByRole('button', { name: 'Replace key' }));
    await waitFor(() => expect(sent('POST', '/v1/platform/users/u3/key/replace')[0]?.body).toEqual({ reason: 'Shared by mistake' }));
  });

  it('another one is created with the owner filled in', async () => {
    answers['POST /v1/platform/businesses'] = () => jsonOk({ id: 'new2' });
    const user = userEvent.setup();
    show(<UserPage />);
    await user.click(await screen.findByRole('button', { name: 'Create business' }));
    const drawer = await screen.findByRole('dialog', { name: 'Create business' });
    expect(drawer).toHaveTextContent('nila@cafe.test');
    expect(within(drawer).queryByRole('tab', { name: 'A new owner' })).toBeNull();
    await user.type(within(drawer).getByLabelText(/^Business name/), 'Nila Three');
    await user.click(within(drawer).getByRole('button', { name: 'Create business' }));
    await waitFor(() => expect(sent('POST', '/v1/platform/businesses')[0]?.body).toEqual({ owner: { userId: 'u3' }, name: 'Nila Three' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/businesses/new2?tab=key'));
  });

  it('a blocked or deleted user gets no new business', async () => {
    for (const status of ['BLOCKED', 'DELETED']) {
      answers['GET /v1/platform/users/u3'] = () => jsonOk(person({ status }));
      const { unmount } = show(<UserPage />);
      await card('Businesses');
      expect(screen.queryByRole('button', { name: 'Create business' }), status).toBeNull();
      unmount();
    }
  });
});

describe('plans and payments name the business', () => {
  const give = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(await screen.findByRole('button', { name: 'Give a plan' }));
    return screen.findByRole('dialog', { name: 'Give a plan' });
  };

  it("an account's plans are listed by business, and a gift asks which one", async () => {
    answers['POST /v1/platform/subscriptions/u3/give'] = () => jsonOk(plans());
    // The first one could be given it: with several, none is picked for you.
    answers['GET /v1/platform/subscriptions/u3'] = () => jsonOk(plans({ businesses: [...plans().businesses].reverse() }));
    const user = userEvent.setup();
    show(<AccountPlan userId="u3" />);
    const now = await card('Plan now');
    const rows = within(now).getAllByRole('row').slice(1).map((r) => r.textContent);
    expect(rows).toEqual([expect.stringMatching(/Nila Express.*Free/), expect.stringMatching(/Cafe Nila.*Offline/)]);
    expect(within(await card('Periods')).getByRole('link', { name: 'Cafe Nila' })).toHaveAttribute('href', '/businesses/a1?tab=subscription');

    const dialog = await give(user);
    await user.type(within(dialog).getByLabelText(/^Note/), 'Paid in cash');
    const save = await within(dialog).findByRole('button', { name: 'Give plan' });
    expect(save).toBeDisabled();
    // One that has it for life cannot be given it again.
    await pickOption(user, within(dialog).getByLabelText(/^Business/), /Cafe Nila/);
    expect(await within(dialog).findByText('This business already has it for life')).toBeInTheDocument();
    expect(save).toBeDisabled();
    await pickOption(user, within(dialog).getByLabelText(/^Business/), /Nila Express/);
    await user.click(save);
    await waitFor(() => expect(sent('POST', '/v1/platform/subscriptions/u3/give')[0]?.body).toMatchObject({ businessId: 'a9', period: 'LIFETIME' }));
  });

  it('a plan can wait for their next business, once', async () => {
    answers['POST /v1/platform/subscriptions/u3/give'] = () => jsonOk(plans());
    const user = userEvent.setup();
    const { unmount } = show(<AccountPlan userId="u3" />);
    let dialog = await give(user);
    await user.type(within(dialog).getByLabelText(/^Note/), 'Paid in cash');
    await pickOption(user, within(dialog).getByLabelText(/^Business/), 'Their next business');
    await user.click(await within(dialog).findByRole('button', { name: 'Give plan' }));
    await waitFor(() => expect(sent('POST', '/v1/platform/subscriptions/u3/give')[0]?.body).toMatchObject({ businessId: null }));
    unmount();

    answers['GET /v1/platform/subscriptions/u3'] = () => jsonOk(plans({ businesses: [], periods: [period({ business: null })] }));
    show(<AccountPlan userId="u3" />);
    expect(await card('Periods')).toHaveTextContent('Their next business');
    // With no business yet it can only be for the next one, which has it already.
    dialog = await give(user);
    expect(await within(dialog).findByText('This business already has it for life')).toBeInTheDocument();
  });

  it('the payments list says which business each is for', async () => {
    answers['GET /v1/platform/payments'] = () => jsonOk(paged([payment(), payment({ id: 'p2', business: null })]));
    answers['GET /v1/platform/payments/totals'] = () => jsonOk({ paid: { count: 2, grossMinor: 800_000 }, refunded: { count: 0, amountMinor: 0 }, unfinished: 0, now: { cloud: 0, lifetime: 1, expiringIn7Days: 0 } });
    show(<PaymentsPage />);
    const rows = (await screen.findAllByRole('row')).slice(1);
    expect(within(rows[0]!).getByRole('link', { name: 'Cafe Nila' })).toHaveAttribute('href', '/businesses/a1?tab=subscription');
    expect(rows[0]).toHaveTextContent('EB-7K2M-9QXA');
    expect(rows[1]).toHaveTextContent('Their next business');
  });

  it('one payment names its business too', async () => {
    pathname = '/payments/p1';
    params = { id: 'p1' };
    answers['GET /v1/platform/payments/p1'] = () => jsonOk(payment({ couponCode: null, discountMinor: 0, refundedMinor: null, paidPeriod: null, can: { recheck: false, refund: false, refundableMinor: 0 } }));
    show(<PaymentPage />);
    expect(within(await card('Payment')).getByRole('link', { name: 'Cafe Nila' })).toHaveAttribute('href', '/businesses/a1?tab=subscription');
  });

  it('accounts with plans say how many of their businesses are covered', async () => {
    const row = (over: object) => ({ user: { id: 'u3', name: 'Nila Iyer', email: null, billing: 'IN_APP' }, lifetime: true, cloudUntil: null, tier: 'OFFLINE', latestPlan: 'One-time payment', paidMinor: 400_000, refundedMinor: 0, payments: 1, lastPaidAt: null, businesses: 2, coveredBusinesses: 1, ...over });
    answers['GET /v1/platform/subscriptions'] = () => jsonOk(paged([row({}), row({ user: { id: 'u4', name: 'One Store', email: null, billing: 'IN_APP' }, businesses: 1 }), row({ user: { id: 'u5', name: 'No Store', email: null, billing: 'IN_APP' }, businesses: 0, coveredBusinesses: 0 })]));
    show(<SubscriptionsPage />);
    const of = async (name: string) => (await screen.findByText(name)).closest('tr')!;
    expect(await of('Nila Iyer')).toHaveTextContent('1 of 2 businesses');
    expect(await of('One Store')).toHaveTextContent('1 of 1 business');
    expect(await of('No Store')).toHaveTextContent('No business yet');
  });

  it('the activity log words the new actions', () => {
    expect(actionText('payment.move')).toBe('Moved a payment between businesses');
    expect(['business.create', 'key.create', 'key.replace', 'key.move', 'user.add'].map(actionText)).toEqual(['Created a business', 'Made an activation key', 'Replaced an activation key', 'Moved an activation key between businesses', 'Added a user']);
  });
});

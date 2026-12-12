// Businesses and users: the lists, one record's page, and every action that shuts somebody out.

import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonErr, jsonOk, renderWithProviders } from './utils';
import BlockedUsersPage from '@/app/(app)/blocked-users/page';
import BusinessTypesPage from '@/app/(app)/business-types/page';
import BusinessPage from '@/app/(app)/businesses/[id]/page';
import BusinessesPage from '@/app/(app)/businesses/page';
import DeletedBusinessesPage from '@/app/(app)/deleted-businesses/page';
import UserPage from '@/app/(app)/users/[id]/page';
import UsersPage from '@/app/(app)/users/page';
import { ShellContext } from '@/components/shell/shell-context';
import { actionText } from '@/lib/admin-actions';
import type { AdminCapability, PlatformMe } from '@/lib/api/types';

const push = vi.fn();
let search = new URLSearchParams();
let pathname = '/businesses';
let params: { id: string } = { id: 'b1' };
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push }),
  usePathname: () => pathname,
  useSearchParams: () => search,
  useParams: () => params,
}));

const business = (over: object = {}) => ({
  id: 'b1',
  name: 'Spice Route',
  slug: 'spice-route',
  status: 'ACTIVE',
  statusReason: null,
  statusChangedAt: null,
  statusChangedBy: null,
  createdAt: '2026-11-01T10:00:00.000Z',
  owner: { userId: 'u1', name: 'Asha Rao', email: 'asha@spice.test', phone: '+919876543210' },
  type: { category: 'Food & Beverage', type: 'Restaurant' },
  brands: 1,
  outlets: 2,
  place: 'Bhubaneswar, Odisha',
  members: 3,
  stores: 1,
  last30: { bills: 1234, netMinor: 45600000 },
  lastActiveAt: '2026-12-01T10:00:00.000Z',
  ...over,
});
const businessDetail = (over: object = {}) => ({ ...business(), brandList: [], outletList: [], legalEntities: [], storeList: [], activity: [], ...over });
const member = (over: object = {}) => ({
  id: 's2',
  userId: 'u2',
  name: 'Ravi Das',
  email: null,
  phone: '+919000000001',
  roles: [{ id: 'r-cashier', name: 'Cashier', outlet: null }],
  isOwner: false,
  isAdmin: false,
  status: 'ACTIVE',
  accountStatus: 'ACTIVE',
  lastLoginAt: null,
  joinedAt: '2026-11-02T10:00:00.000Z',
  ...over,
});
const ROLES = [
  { id: 'r-owner', name: 'Owner', isOwner: true },
  { id: 'r-manager', name: 'Manager', isOwner: false },
  { id: 'r-cashier', name: 'Cashier', isOwner: false },
];
const person = (over: object = {}) => ({
  id: 'u2',
  name: 'Ravi Das',
  email: 'ravi@das.test',
  status: 'ACTIVE',
  statusReason: null,
  statusChangedAt: null,
  statusChangedBy: null,
  isAdmin: false,
  signsInWith: ['PHONE_OTP'],
  businesses: [{ id: 'b1', name: 'Spice Route', role: 'Cashier' }],
  installs: 1,
  lastLoginAt: null,
  createdAt: '2026-11-02T10:00:00.000Z',
  ...over,
});
const personDetail = (over: object = {}) => ({ ...person(), memberships: [], installList: [], sessions: [], activity: [], ...over });
const paged = (items: unknown[], total = items.length) => ({ items, total, page: 1, limit: 50 });
const typeRow = (over: object = {}) => ({ id: 't1', code: 'CAFE', name: 'Cafe', sortOrder: 1, isActive: true, brands: 2, createdAt: '2026-11-01T10:00:00.000Z', ...over });
const CATEGORIES = {
  categories: [
    { ...typeRow({ id: 'c1', code: 'FOOD', name: 'Food & Beverage' }), types: [typeRow(), typeRow({ id: 't2', code: 'BAKERY', name: 'Bakery', isActive: false, brands: 0 })] },
    { ...typeRow({ id: 'c2', code: 'RETAIL', name: 'Retail', brands: 0 }), types: [typeRow({ id: 't3', code: 'GROCERY', name: 'Grocery', brands: 0 })] },
  ],
};

let calls: Array<{ method: string; path: string; query: Record<string, string>; body: unknown }>;
let answers: Record<string, () => Response>;

beforeEach(() => {
  push.mockReset();
  search = new URLSearchParams();
  pathname = '/businesses';
  params = { id: 'b1' };
  calls = [];
  answers = {
    'GET /v1/platform/businesses': () => jsonOk(paged([business(), business({ id: 'b2', name: 'New Cafe', status: 'TRIAL', owner: null, type: null })])),
    'GET /v1/platform/businesses/b1': () => jsonOk(businessDetail()),
    'GET /v1/platform/businesses/b1/members': () =>
      jsonOk({
        ...paged([member({ id: 's1', userId: 'u1', name: 'Asha Rao', roles: [{ id: 'r-owner', name: 'Owner', outlet: null }], isOwner: true }), member()]),
        roles: ROLES,
      }),
    'GET /v1/platform/business-types': () => jsonOk(CATEGORIES),
    'GET /v1/platform/users': () => jsonOk(paged([person(), person({ id: 'u9', name: 'Boss', isAdmin: true, businesses: [] })])),
    'GET /v1/platform/users/u2': () => jsonOk(personDetail()),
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
const items = async () => (await screen.findAllByRole('menuitem')).map((m) => m.textContent?.trim());

function inShell(ui: React.ReactElement, permissions: AdminCapability[], isSuperAdmin = false) {
  const me = {
    userId: 'me',
    name: 'Me',
    email: null,
    grantedAt: '2026-11-30T10:00:00.000Z',
    role: { id: 'r', key: 'k', name: 'Role', color: '#5b45da', isSuperAdmin },
    permissions,
  } as PlatformMe;
  return renderWithProviders(<ShellContext.Provider value={{ me, openPalette: vi.fn(), signOut: async () => {} }}>{ui}</ShellContext.Provider>);
}

describe('All Business', () => {
  it('shows each business with its owner, type and state, and asks the server for a filter', async () => {
    const user = userEvent.setup();
    renderWithProviders(<BusinessesPage />);
    const row = (await screen.findByText('Spice Route')).closest('tr')!;
    expect(within(row).getByText('Asha Rao')).toBeInTheDocument();
    expect(within(row).getByText('Restaurant')).toBeInTheDocument();
    expect(within(row).getByText('Active')).toBeInTheDocument();
    const trial = screen.getByText('New Cafe').closest('tr')!;
    expect(within(trial).getByText('No owner')).toBeInTheDocument();
    expect(within(trial).getByText('Not chosen')).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Search businesses' }), 'spice');
    await waitFor(() => expect(sent('GET', '/v1/platform/businesses').at(-1)!.query.q).toBe('spice'));
  });

  it('suspending needs a reason, says the app keeps billing, and sends both', async () => {
    answers['POST /v1/platform/businesses/b1/status'] = () => jsonOk(business({ status: 'SUSPENDED' }));
    const user = userEvent.setup();
    renderWithProviders(<BusinessesPage />);
    await screen.findByText('Spice Route');
    await user.click(screen.getByRole('button', { name: 'Actions for Spice Route' }));
    await user.click(await screen.findByRole('menuitem', { name: /Suspend/ }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('keeps billing and keeps uploading');
    const confirm = within(dialog).getByRole('button', { name: 'Suspend business' });
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/^Reason/), 'Unpaid dues');
    await user.click(confirm);
    await waitFor(() => expect(sent('POST', '/v1/platform/businesses/b1/status')[0]?.body).toEqual({ change: 'SUSPEND', reason: 'Unpaid dues' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it("a refusal is shown in the server's words and the dialog stays open", async () => {
    answers['POST /v1/platform/businesses/b1/status'] = () => jsonErr('CONFLICT', 'Asha signs in to this console through this business', 409);
    const user = userEvent.setup();
    renderWithProviders(<BusinessesPage />);
    await screen.findByText('Spice Route');
    await user.click(screen.getByRole('button', { name: 'Actions for Spice Route' }));
    await user.click(await screen.findByRole('menuitem', { name: /Close/ }));
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Close business' });
    await user.type(within(dialog).getByLabelText(/^Reason/), 'Duplicate');
    expect(confirm).toBeDisabled();
    await user.click(within(dialog).getByRole('checkbox'));
    await user.click(confirm);
    expect(await screen.findByText(/signs in to this console through this business/)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('a failed list offers a retry, and an empty one says so', async () => {
    answers['GET /v1/platform/businesses'] = () => jsonErr('INTERNAL', 'Something broke', 500);
    const { unmount } = renderWithProviders(<BusinessesPage />);
    expect(await screen.findByRole('button', { name: /try again|retry/i })).toBeInTheDocument();
    unmount();
    answers['GET /v1/platform/businesses'] = () => jsonOk(paged([]));
    renderWithProviders(<BusinessesPage />);
    expect(await screen.findByText(/No businesses/)).toBeInTheDocument();
  });
});

describe('Deleted Business', () => {
  it('lists closed businesses and restores one without asking for a reason', async () => {
    answers['GET /v1/platform/businesses'] = () => jsonOk(paged([business({ status: 'CLOSED', statusReason: 'Duplicate', statusChangedBy: 'Me', statusChangedAt: '2026-12-01T10:00:00.000Z' })]));
    answers['POST /v1/platform/businesses/b1/status'] = () => jsonOk(business());
    const user = userEvent.setup();
    renderWithProviders(<DeletedBusinessesPage />);
    expect(await screen.findByText('Duplicate')).toBeInTheDocument();
    expect(sent('GET', '/v1/platform/businesses')[0]!.query.status).toBe('CLOSED');
    await user.click(screen.getByRole('button', { name: /Restore/ }));
    await waitFor(() => expect(sent('POST', '/v1/platform/businesses/b1/status')[0]?.body).toEqual({ change: 'RESTORE' }));
  });
});

describe("one business's page", () => {
  it('the open tab is in the address, and each state offers only its own actions', async () => {
    pathname = '/businesses/b1';
    const { unmount } = renderWithProviders(<BusinessPage />);
    expect(await screen.findByRole('button', { name: /Suspend/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Restore business/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Members' })).toHaveAttribute('href', '/businesses/b1?tab=members');
    unmount();

    answers['GET /v1/platform/businesses/b1'] = () => jsonOk(businessDetail({ status: 'CLOSED' }));
    search = new URLSearchParams('tab=members');
    renderWithProviders(<BusinessPage />);
    expect(await screen.findByRole('button', { name: /Restore business/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Suspend/ })).toBeNull();
    // A closed business's people cannot be changed.
    expect(await screen.findByText('Ravi Das')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Actions for Ravi Das' })).toBeNull();
  });

  it('a member is blocked here, and removed only after a confirm', async () => {
    answers['PATCH /v1/platform/businesses/b1/members/s2'] = () => jsonOk(member({ status: 'SUSPENDED' }));
    search = new URLSearchParams('tab=members');
    const user = userEvent.setup();
    renderWithProviders(<BusinessPage />);
    await screen.findByText('Ravi Das');
    await user.click(screen.getByRole('button', { name: 'Actions for Ravi Das' }));
    expect(await items()).toEqual(['Change role', 'Block here', 'Remove from business']);
    await user.click(screen.getByRole('menuitem', { name: /Block here/ }));
    await waitFor(() => expect(sent('PATCH', '/v1/platform/businesses/b1/members/s2')[0]?.body).toEqual({ action: 'BLOCK' }));

    await user.click(screen.getByRole('button', { name: 'Actions for Ravi Das' }));
    await user.click(await screen.findByRole('menuitem', { name: /Remove from business/ }));
    expect(sent('PATCH', '/v1/platform/businesses/b1/members/s2')).toHaveLength(1);
    await user.click(await screen.findByRole('button', { name: 'Remove member' }));
    await waitFor(() => expect(sent('PATCH', '/v1/platform/businesses/b1/members/s2')[1]?.body).toEqual({ action: 'REMOVE' }));
  });

  it('only a Super Admin can make an owner', async () => {
    search = new URLSearchParams('tab=members');
    answers['PATCH /v1/platform/businesses/b1/members/s2'] = () => jsonOk(member());
    const user = userEvent.setup();
    const openRoles = async () => {
      await screen.findByText('Ravi Das');
      await user.click(screen.getByRole('button', { name: 'Actions for Ravi Das' }));
      await user.click(await screen.findByRole('menuitem', { name: /Change role/ }));
      await user.click(within(await screen.findByRole('dialog')).getByRole('combobox'));
      return screen.findByRole('option', { name: 'Owner' });
    };
    const { unmount } = inShell(<BusinessPage />, ['businesses']);
    const locked = await openRoles();
    expect(locked.hasAttribute('data-disabled') || locked.getAttribute('aria-disabled') === 'true').toBe(true);
    unmount();

    inShell(<BusinessPage />, ['businesses'], true);
    await user.click(await openRoles());
    await user.click(screen.getByRole('button', { name: 'Save role' }));
    await waitFor(() => expect(sent('PATCH', '/v1/platform/businesses/b1/members/s2')[0]?.body).toEqual({ roleId: 'r-owner' }));
  });

  it('a person is a link only for a role that opens User management', async () => {
    const { unmount } = inShell(<BusinessPage />, ['businesses']);
    expect((await screen.findAllByText('Asha Rao')).every((e) => e.closest('a') === null)).toBe(true);
    unmount();
    inShell(<BusinessPage />, ['businesses', 'users']);
    expect(await screen.findByRole('link', { name: 'Asha Rao' })).toHaveAttribute('href', '/users/u1');
  });
});

describe("a business's brands", () => {
  const withBrand = (over: object = {}) =>
    businessDetail({ brandList: [{ id: 'br1', name: 'Spice Online', category: 'Food & Beverage', type: 'Cafe', typeId: 't1', createdAt: '2026-11-01T10:00:00.000Z' }], ...over });

  it("changes a brand's type, offering only switched-on sub-types of the chosen type", async () => {
    answers['GET /v1/platform/businesses/b1'] = () => jsonOk(withBrand());
    answers['PATCH /v1/platform/businesses/b1/brands/br1/type'] = () => jsonOk(withBrand());
    search = new URLSearchParams('tab=outlets');
    const user = userEvent.setup();
    renderWithProviders(<BusinessPage />);
    await user.click(await screen.findByRole('button', { name: 'Actions for Spice Online' }));
    await user.click(await screen.findByRole('menuitem', { name: /Change type/ }));
    const dialog = await screen.findByRole('dialog');
    const [typeBox, subBox] = within(dialog).getAllByRole('combobox');
    expect(typeBox).toHaveTextContent('Food & Beverage');
    expect(subBox).toHaveTextContent('Cafe');
    expect(within(dialog).getByRole('button', { name: 'Save type' })).toBeDisabled();

    await user.click(subBox!);
    expect(await screen.findByRole('option', { name: 'Cafe' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Bakery' })).toBeNull();
    await user.keyboard('{Escape}');

    await user.click(typeBox!);
    await user.click(await screen.findByRole('option', { name: 'Retail' }));
    expect(within(dialog).getByRole('button', { name: 'Save type' })).toBeDisabled();
    await user.click(subBox!);
    await user.click(await screen.findByRole('option', { name: 'Grocery' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save type' }));
    await waitFor(() => expect(sent('PATCH', '/v1/platform/businesses/b1/brands/br1/type')[0]?.body).toEqual({ businessTypeId: 't3' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('a list that fails to load says so and offers a retry, and claims nothing about the brand', async () => {
    answers['GET /v1/platform/businesses/b1'] = () => jsonOk(withBrand());
    answers['GET /v1/platform/business-types'] = () => jsonErr('INTERNAL', 'Database error', 500);
    search = new URLSearchParams('tab=outlets');
    const user = userEvent.setup();
    renderWithProviders(<BusinessPage />);
    await user.click(await screen.findByRole('button', { name: 'Actions for Spice Online' }));
    await user.click(await screen.findByRole('menuitem', { name: /Change type/ }));
    const dialog = await screen.findByRole('dialog');
    const retry = await within(dialog).findByRole('button', { name: 'Try again' });
    expect(within(dialog).queryByText(/switched off/)).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Save type' })).toBeDisabled();
    answers['GET /v1/platform/business-types'] = () => jsonOk(CATEGORIES);
    await user.click(retry);
    expect(await within(dialog).findByRole('combobox', { name: /Sub-type/ })).toHaveTextContent('Cafe');
  });

  it('the activity log words a type change and a new type in plain words', () => {
    expect(actionText('business.type')).toBe('Changed what kind of business a brand is');
    expect(actionText('business_category.create')).toBe('Added a business type');
    expect(actionText('business_type.create')).toBe('Added a business sub-type');
  });

  it('a closed business offers no change', async () => {
    answers['GET /v1/platform/businesses/b1'] = () => jsonOk(withBrand({ status: 'CLOSED' }));
    search = new URLSearchParams('tab=outlets');
    renderWithProviders(<BusinessPage />);
    expect(await screen.findByText('Spice Online')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Actions for Spice Online' })).toBeNull();
  });
});

describe('Business Types', () => {
  it('adds a new type with only a name', async () => {
    answers['POST /v1/platform/business-types/categories'] = () => jsonOk(CATEGORIES);
    const user = userEvent.setup();
    renderWithProviders(<BusinessTypesPage />);
    await screen.findByText('Food & Beverage');
    await user.click(screen.getByRole('button', { name: 'Add type' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('combobox')).toBeNull();
    await user.type(within(dialog).getByLabelText(/^Name/), 'Pharmacy');
    await user.click(within(dialog).getByRole('button', { name: 'Add type' }));
    await waitFor(() => expect(sent('POST', '/v1/platform/business-types/categories')[0]?.body).toEqual({ name: 'Pharmacy' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('moves a sub-type to another type, never into a switched-off one', async () => {
    answers['GET /v1/platform/business-types'] = () =>
      jsonOk({ categories: [...CATEGORIES.categories, { ...typeRow({ id: 'c3', code: 'OLD', name: 'Old Trade', isActive: false, brands: 0 }), types: [] }] });
    answers['PATCH /v1/platform/business-types/types/t1'] = () => jsonOk(CATEGORIES);
    const user = userEvent.setup();
    renderWithProviders(<BusinessTypesPage />);
    await user.click(await screen.findByRole('button', { name: 'Show Food & Beverage sub-types' }));
    await user.click(screen.getByRole('button', { name: 'Actions for Cafe' }));
    await user.click(await screen.findByRole('menuitem', { name: /Edit sub-type/ }));
    const dialog = await screen.findByRole('dialog');
    const box = within(dialog).getByRole('combobox');
    expect(box).toHaveTextContent('Food & Beverage');
    await user.click(box);
    const off = await screen.findByRole('option', { name: /Old Trade/ });
    expect(off.hasAttribute('data-disabled') || off.getAttribute('aria-disabled') === 'true').toBe(true);
    await user.click(screen.getByRole('option', { name: 'Retail' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    // Moved without a new order, it goes last in Retail.
    await waitFor(() => expect(sent('PATCH', '/v1/platform/business-types/types/t1')[0]?.body).toEqual({ name: 'Cafe', categoryId: 'c2' }));
  });

  it("a saved change refreshes the businesses that show it", async () => {
    answers['PATCH /v1/platform/business-types/types/t1'] = () => jsonOk(CATEGORIES);
    pathname = '/businesses/b1';
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <BusinessTypesPage />
        <BusinessPage />
      </>,
    );
    await waitFor(() => expect(sent('GET', '/v1/platform/businesses/b1')).toHaveLength(1));
    await user.click(await screen.findByRole('button', { name: 'Show Food & Beverage sub-types' }));
    await user.click(screen.getByRole('button', { name: 'Actions for Cafe' }));
    await user.click(await screen.findByRole('menuitem', { name: /Edit sub-type/ }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent('GET', '/v1/platform/businesses/b1').length).toBeGreaterThan(1));
  });

  it('a rename that stays put keeps sending the order, and a type is never moved', async () => {
    answers['PATCH /v1/platform/business-types/types/t1'] = () => jsonOk(CATEGORIES);
    answers['PATCH /v1/platform/business-types/categories/c2'] = () => jsonOk(CATEGORIES);
    const user = userEvent.setup();
    renderWithProviders(<BusinessTypesPage />);
    await user.click(await screen.findByRole('button', { name: 'Show Food & Beverage sub-types' }));
    await user.click(screen.getByRole('button', { name: 'Actions for Cafe' }));
    await user.click(await screen.findByRole('menuitem', { name: /Edit sub-type/ }));
    let dialog = await screen.findByRole('dialog');
    await user.clear(within(dialog).getByLabelText(/^Name/));
    await user.type(within(dialog).getByLabelText(/^Name/), 'Café');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent('PATCH', '/v1/platform/business-types/types/t1')[0]?.body).toEqual({ name: 'Café', sortOrder: 1 }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Actions for Retail' }));
    await user.click(await screen.findByRole('menuitem', { name: /Edit type/ }));
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('combobox')).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent('PATCH', '/v1/platform/business-types/categories/c2')[0]?.body).toEqual({ name: 'Retail', sortOrder: 1 }));
  });

  it('opens a type, finds a sub-type by search, and switches one off after a confirm', async () => {
    answers['PATCH /v1/platform/business-types/types/t1'] = () => jsonOk(CATEGORIES);
    const user = userEvent.setup();
    renderWithProviders(<BusinessTypesPage />);
    await screen.findByText('Food & Beverage');
    expect(screen.queryByText('Cafe')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Show Food & Beverage sub-types' }));
    expect(screen.getByText('Bakery')).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Search business types' }), 'caf');
    expect(screen.queryByText('Bakery')).toBeNull();
    expect(screen.queryByText('Retail')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Actions for Cafe' }));
    await user.click(await screen.findByRole('menuitem', { name: /Switch off/ }));
    expect(sent('PATCH', '/v1/platform/business-types/types/t1')).toHaveLength(0);
    await user.click(await screen.findByRole('button', { name: 'Switch off' }));
    await waitFor(() => expect(sent('PATCH', '/v1/platform/business-types/types/t1')[0]?.body).toEqual({ isActive: false }));
  });

  it("adds a sub-type, and puts the server's sentence on the name", async () => {
    answers['POST /v1/platform/business-types/types'] = () =>
      new Response(JSON.stringify({ success: false, code: 'CONFLICT', message: 'Bakery is already there', details: { field: 'name' } }), {
        status: 409,
        headers: { 'content-type': 'application/json' },
      });
    const user = userEvent.setup();
    renderWithProviders(<BusinessTypesPage />);
    await screen.findByText('Food & Beverage');
    await user.click(screen.getByRole('button', { name: 'Add sub-type' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^Name/), 'Bakery');
    await user.click(within(dialog).getByRole('button', { name: 'Add sub-type' }));
    await waitFor(() => expect(sent('POST', '/v1/platform/business-types/types')[0]?.body).toEqual({ categoryId: 'c1', name: 'Bakery' }));
    expect(await within(dialog).findByText('Bakery is already there')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('All Users', () => {
  beforeEach(() => {
    pathname = '/users';
  });

  it('filters on the server, and never offers to shut out an Eatinsta admin', async () => {
    const user = userEvent.setup();
    renderWithProviders(<UsersPage />);
    await screen.findByText('Ravi Das');
    await user.click(screen.getByRole('button', { name: 'Actions for Boss' }));
    expect(await items()).toEqual(['View details']);
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Actions for Ravi Das' }));
    expect(await items()).toEqual(['View details', 'Sign out everywhere', 'Block', 'Delete']);
  });

  it('deleting needs a reason and a tick', async () => {
    answers['POST /v1/platform/users/u2/status'] = () => jsonOk(personDetail({ status: 'DELETED' }));
    const user = userEvent.setup();
    renderWithProviders(<UsersPage />);
    await screen.findByText('Ravi Das');
    await user.click(screen.getByRole('button', { name: 'Actions for Ravi Das' }));
    await user.click(await screen.findByRole('menuitem', { name: /Delete/ }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('does not erase their data');
    const confirm = within(dialog).getByRole('button', { name: 'Delete user' });
    await user.type(within(dialog).getByLabelText(/^Reason/), 'Asked to');
    expect(confirm).toBeDisabled();
    await user.click(within(dialog).getByRole('checkbox'));
    await user.click(confirm);
    await waitFor(() => expect(sent('POST', '/v1/platform/users/u2/status')[0]?.body).toEqual({ change: 'DELETE', reason: 'Asked to' }));
  });

  it('a blocked user is unblocked from Blocked Users', async () => {
    answers['GET /v1/platform/users'] = () => jsonOk(paged([person({ status: 'BLOCKED', statusReason: 'Fraud', statusChangedBy: 'Me', statusChangedAt: '2026-12-01T10:00:00.000Z' })]));
    answers['POST /v1/platform/users/u2/status'] = () => jsonOk(personDetail());
    const user = userEvent.setup();
    renderWithProviders(<BlockedUsersPage />);
    expect(await screen.findByText('Fraud')).toBeInTheDocument();
    expect(sent('GET', '/v1/platform/users')[0]!.query.status).toBe('BLOCKED');
    await user.click(screen.getByRole('button', { name: 'Unblock Ravi Das' }));
    await waitFor(() => expect(sent('POST', '/v1/platform/users/u2/status')[0]?.body).toEqual({ change: 'UNBLOCK' }));
  });
});

describe("one user's page", () => {
  beforeEach(() => {
    pathname = '/users/u2';
    params = { id: 'u2' };
  });

  it('only the name can be edited', async () => {
    answers['PATCH /v1/platform/users/u2'] = () => jsonOk(personDetail({ name: 'Ravi K Das' }));
    const user = userEvent.setup();
    renderWithProviders(<UserPage />);
    await user.click(await screen.findByRole('button', { name: /Edit name/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByRole('textbox')).toHaveLength(1);
    await user.clear(within(dialog).getByLabelText(/^Name/));
    await user.type(within(dialog).getByLabelText(/^Name/), 'Ravi K Das');
    await user.click(within(dialog).getByRole('button', { name: 'Save name' }));
    await waitFor(() => expect(sent('PATCH', '/v1/platform/users/u2')[0]?.body).toEqual({ name: 'Ravi K Das' }));
  });

  it('an admin account has no actions here, and a deleted one can only be restored', async () => {
    answers['GET /v1/platform/users/u2'] = () => jsonOk(personDetail({ isAdmin: true }));
    const { unmount } = inShell(<UserPage />, ['users', 'team']);
    expect(await screen.findByRole('link', { name: /Manage in Admin User/ })).toHaveAttribute('href', '/admin-users');
    for (const name of [/^Block/, /^Delete/, /Sign out everywhere/, /Edit name/]) expect(screen.queryByRole('button', { name })).toBeNull();
    unmount();

    answers['GET /v1/platform/users/u2'] = () => jsonOk(personDetail({ status: 'DELETED' }));
    renderWithProviders(<UserPage />);
    expect(await screen.findByRole('button', { name: /Restore user/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Block/ })).toBeNull();
  });
});

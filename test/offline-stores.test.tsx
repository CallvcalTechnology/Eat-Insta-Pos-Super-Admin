// Offline store management (owner, 2026-12-07): every store the Eatinsta IQ app
// reported, its list (search and filters on the server) and its page (owner, key,
// phones, and its sales page when it sends sales). Pages are mounted whole with
// fetch mocked, so what is asserted is what the server would receive.

import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, jsonOk } from './utils';
import StoresPage from '@/app/(app)/stores/page';
import OfflineStorePage from '@/app/(app)/stores/[id]/page';
import type { OfflineStoreDetail, OfflineStoreSummary } from '@/lib/api/types';

const push = vi.fn();
let params: { id: string } = { id: '' };
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push }),
  usePathname: () => '/stores',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => params,
}));

const STORE = '0193a111-0000-7000-8000-000000000001';
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

const store = (over: Partial<OfflineStoreSummary> = {}): OfflineStoreSummary => ({
  id: STORE,
  name: 'Paid Store',
  contactPhone: '+919999900001',
  owner: { id: 'u1', name: 'Asha Rao', email: 'asha@example.com' },
  key: { id: 'k1', shortName: 'EIK-008J', status: 'ACTIVE', userId: 'u1' },
  phones: 2,
  verified: true,
  online: { id: STORE, status: 'ACTIVE' },
  firstSeenAt: '2026-12-01T09:00:00.000Z',
  lastSeenAt: ago(20_000),
  ...over,
});

const paged = (items: unknown[]) => jsonOk({ items, total: items.length, page: 1, limit: 50 });

interface Call {
  path: string;
  query: URLSearchParams;
}
let calls: Call[];
let answer: (c: Call) => Response;

beforeEach(() => {
  window.sessionStorage.setItem('eia.accessToken', 'access-1');
  calls = [];
  push.mockReset();
  params = { id: '' };
  answer = () => paged([]);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const u = new URL(url);
      const call = { path: u.pathname, query: u.searchParams };
      calls.push(call);
      return answer(call);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const rowsOf = async () => within(await screen.findByRole('table')).getAllByRole('row').slice(1);

describe('the offline stores list', () => {
  it('lists every store, verified or not, sending sales or not', async () => {
    answer = () =>
      paged([
        store(),
        store({
          id: 's2',
          name: 'Corner Cafe',
          contactPhone: null,
          owner: null,
          verified: false,
          online: null,
          key: { id: 'k2', shortName: 'EIK-K2QM', status: 'REVOKED', userId: null },
          phones: 1,
        }),
        store({ id: 's3', name: null, online: { id: 's3', status: 'ERASED' } }),
        // Verified by phone before Google (no person), and its phones are gone: no key.
        store({ id: 's4', name: 'Old Diner', owner: null, verified: true, key: null, phones: 0 }),
      ]);
    renderWithProviders(<StoresPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Stores' })).toBeInTheDocument();
    const table = await screen.findByRole('table');
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      'Store',
      'Owner',
      'Key',
      'Phones',
      'Sales upload',
      'Last seen',
    ]);
    const [a, b, c, d] = await rowsOf();
    expect(within(a!).getByRole('link', { name: 'Paid Store' })).toHaveAttribute('href', `/stores/${STORE}`);
    expect(within(a!).getByText('+91 99999 00001').className).toContain('text-fg-muted');
    expect(within(a!).getByRole('link', { name: 'Asha Rao' })).toHaveAttribute('href', '/users/u1');
    expect(within(a!).getByText('EIK-008J')).toBeInTheDocument();
    expect(within(a!).getByText('On').className).toContain('text-success');
    expect(within(a!).getByText('just now')).toBeInTheDocument();

    // Not verified: no owner, the neutral badge; a revoked key says so; no upload is Off.
    expect(within(b!).getByText('Not verified').className).toContain('text-fg-muted');
    expect(within(b!).getByText('Revoked').className).toContain('text-danger');
    expect(within(b!).getByText('Off').className).toContain('text-fg-muted');

    // A store with no name goes by the start of its ID; erased sales say so.
    expect(within(c!).getByRole('link', { name: 'Store s3' })).toBeInTheDocument();
    expect(within(c!).getByText('Erased').className).toContain('text-warning');

    expect(within(d!).getByText('Verified · phone')).toBeInTheDocument();
    expect(within(d!).getAllByRole('cell')[2]!.textContent).toBe('—');

    for (const row of [a, b, c, d]) {
      for (const cell of within(row!).getAllByRole('cell')) expect(cell.textContent!.trim()).not.toBe('');
      expect(row!.textContent).not.toMatch(/null|undefined|NaN/);
    }

    // The whole row opens the store.
    await userEvent.setup().click(within(b!).getByText('EIK-K2QM'));
    expect(push).toHaveBeenCalledWith('/stores/s2');
  });

  it('the search and both filters reach the API as q, verified and online', async () => {
    const user = userEvent.setup();
    renderWithProviders(<StoresPage />);
    const list = () => calls.filter((c) => c.path === '/v1/platform/offline-stores');
    await waitFor(() => expect(list()).toHaveLength(1));
    expect(list()[0]!.query.get('verified')).toBeNull();
    expect(list()[0]!.query.get('online')).toBeNull();

    await user.type(screen.getByRole('textbox', { name: 'Search stores' }), 'paid');
    await waitFor(() => expect(list().at(-1)!.query.get('q')).toBe('paid'));
    await user.click(screen.getByRole('button', { name: /^Filters/ }));
    await user.click(within(screen.getByRole('tablist', { name: 'Verified' })).getByRole('tab', { name: 'Not verified' }));
    await waitFor(() => expect(list().at(-1)!.query.get('verified')).toBe('false'));
    await user.click(within(screen.getByRole('tablist', { name: 'Sales upload' })).getByRole('tab', { name: 'On' }));
    await waitFor(() => expect(list().at(-1)!.query.get('online')).toBe('true'));
    expect(list().at(-1)!.query.get('q')).toBe('paid');
    expect(list().at(-1)!.query.get('verified')).toBe('false');
    await user.click(within(screen.getByRole('tablist', { name: 'Verified' })).getByRole('tab', { name: 'All' }));
    await waitFor(() => expect(list().at(-1)!.query.get('verified')).toBeNull());
    expect(list().at(-1)!.query.get('page')).toBe('1');
  });

  it('an empty list says so; an empty search offers to clear it', async () => {
    const user = userEvent.setup();
    renderWithProviders(<StoresPage />);
    expect(await screen.findByText('No stores yet')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Search stores' }), 'nobody');
    expect(await screen.findByText('No stores match “nobody”')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByRole('textbox', { name: 'Search stores' })).toHaveValue('');
  });
});

describe("an offline store's page", () => {
  const detail = (over: Partial<OfflineStoreDetail> = {}): OfflineStoreDetail => ({
    ...store(),
    phoneList: [
      {
        installId: 'i1',
        deviceModel: 'realme RMX3660',
        platform: 'ANDROID',
        osVersion: '15',
        appVersion: '1.0.0',
        verification: 'GOOGLE',
        keyShortName: 'EIK-008J',
        firstCheckInAt: '2026-12-01T09:00:00.000Z',
        lastCheckInAt: ago(20_000),
        consentWithdrawnAt: null,
        erasedByAdminAt: null,
      },
      {
        installId: 'i2',
        deviceModel: null,
        platform: null,
        osVersion: null,
        appVersion: null,
        verification: 'NONE',
        keyShortName: 'EIK-008J',
        firstCheckInAt: '2026-12-01T09:00:00.000Z',
        lastCheckInAt: '2026-12-02T09:00:00.000Z',
        consentWithdrawnAt: '2026-12-02T09:00:00.000Z',
        erasedByAdminAt: null,
      },
    ],
    ...over,
  });
  const section = (name: string) => screen.getByRole('heading', { level: 2, name }).closest('[data-section]') as HTMLElement;

  it('shows the owner, the key, its phones and a way to its sales', async () => {
    params = { id: STORE };
    answer = () => jsonOk(detail());
    renderWithProviders(<OfflineStorePage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Paid Store' })).toBeInTheDocument();
    expect(calls.map((c) => c.path)).toContain(`/v1/platform/offline-stores/${STORE}`);

    const facts = section('This store');
    expect(within(facts).getByRole('link', { name: /Asha Rao/ })).toHaveAttribute('href', '/users/u1');
    expect(within(facts).getByRole('link', { name: 'EIK-008J' })).toHaveAttribute('href', '/keys/k1');
    expect(within(facts).getByText('+91 99999 00001')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Sales/ })).toHaveAttribute('href', `/restaurants/${STORE}`);

    const [p1, p2] = within(section('Phones')).getAllByRole('row').slice(1);
    expect(within(p1!).getByRole('link', { name: 'realme RMX3660' })).toHaveAttribute('href', '/installs/i1');
    expect(within(p1!).getByText('Verified · Google')).toBeInTheDocument();
    expect(within(p2!).getByRole('link', { name: 'Install i2' })).toHaveAttribute('href', '/installs/i2');
    expect(within(p2!).getByText('Withdrawn').className).toContain('text-warning');
  });

  it('a store whose phones are all gone says so, with no key', async () => {
    params = { id: STORE };
    answer = () => jsonOk(detail({ key: null, phones: 0, verified: false, phoneList: [] }));
    renderWithProviders(<OfflineStorePage />);
    await screen.findByRole('heading', { level: 1, name: 'Paid Store' });
    expect(screen.getByText(/Its phones were erased or withdrew consent/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Sales/ })).toHaveAttribute('href', `/restaurants/${STORE}`);
  });

  it('a store with more phones than it lists says how many it shows', async () => {
    params = { id: STORE };
    answer = () => jsonOk(detail({ phones: 60 }));
    renderWithProviders(<OfflineStorePage />);
    expect(await screen.findByText('The 2 latest of 60 phones.')).toBeInTheDocument();
  });

  it('a store that sends no sales and has no owner has no Sales button and says Not verified', async () => {
    params = { id: STORE };
    answer = () => jsonOk(detail({ owner: null, verified: false, online: null }));
    renderWithProviders(<OfflineStorePage />);
    await screen.findByRole('heading', { level: 1, name: 'Paid Store' });
    expect(screen.queryByRole('link', { name: /Sales/ })).toBeNull();
    expect(within(section('This store')).getByText('Not verified')).toBeInTheDocument();
    expect(within(section('This store')).getByText('Off')).toBeInTheDocument();
  });

  it('a store the server does not know shows the error in the same frame', async () => {
    params = { id: 'nope' };
    answer = () =>
      new Response(JSON.stringify({ success: false, code: 'NOT_FOUND', message: 'Store not found' }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      });
    renderWithProviders(<OfflineStorePage />);
    expect(await screen.findByRole('button', { name: /Try again|Retry/ })).toBeInTheDocument();
  });
});

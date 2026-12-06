// Stores (EATINSTA_M2A_INSIGHTS_PLAN, W1): the list of stores whose phone sends
// its sales, a store's page (its devices, the figure checks, parked rows),
// erase and revoking one phone's token, the install page's link to its store,
// and the admin's own pins (Next 16.4.6, raw HTML a lint error).
//
// Pages are mounted whole with fetch mocked in D5's exact shapes, so what is
// asserted is what the server would receive and what a person would see.

import * as React from 'react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from './utils';
import { caseAnswer } from './cases';
import RestaurantsPage from '@/app/(app)/restaurants/page';
import RestaurantPage from '@/app/(app)/restaurants/[id]/page';
import InstallPage from '@/app/(app)/installs/[id]/page';
import { itemsFor, NAV } from '@/lib/nav';
import { formatDateTime } from '@/lib/format';
import type {
  DayFigures,
  FigureCheck,
  InstallDetail,
  RestaurantDetail,
  RestaurantDevice,
  RestaurantSummary,
} from '@/lib/api/types';
import type { Section } from '@/lib/analytics/types';

const push = vi.fn();
let params: { id: string } = { id: '' };
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push }),
  usePathname: () => '/restaurants',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => params,
}));

const STORE = '0193a111-0000-7000-8000-000000000001';
const INSTALL = 'i0000000-0000-7000-8000-000000000001';
const DEVICE = '0193b222-0000-7000-8000-00000000000d';
const SD1 = '0193c333-0000-7000-8000-000000000001';
const SD0 = '0193c333-0000-7000-8000-000000000000';
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

const summary = (over: Partial<RestaurantSummary> = {}): RestaurantSummary => ({
  id: STORE,
  name: 'Eatinsta Test',
  status: 'ACTIVE',
  tenant: { id: 'tn000000-0000-7000-8000-000000000001', name: 'Eatinsta Test' },
  owner: { userId: 'u1', name: 'Asha Rao', phone: '+919999900001', email: null },
  adoptedAt: '2026-12-07T09:00:00.000Z',
  uploadStatus: 'ON',
  uploader: {
    syncDeviceId: SD1,
    deviceId: DEVICE,
    installId: INSTALL,
    status: 'ACTIVE',
    lastHelloAt: ago(30_000),
    lastPushAt: ago(20_000),
    appVersion: '1.0.0',
    appBuild: 1,
    clockSkewSeconds: 2,
  },
  lastUploadAt: ago(20_000),
  dataFrom: 20261201,
  dataTo: 20261212,
  last30: { bills: 41, netMinor: 1834500 },
  figures: { checked: 7, mismatched: 0 },
  ...over,
});

const device = (over: Partial<RestaurantDevice> = {}): RestaurantDevice => ({
  syncDeviceId: SD1,
  deviceId: DEVICE,
  installId: INSTALL,
  userId: 'u1',
  status: 'ACTIVE',
  copyId: '0193d444-0000-7000-8000-000000000001',
  receivedMark: 17480,
  rowsReceived: 18234,
  rowsScrubbed: 0,
  rowsParked: 0,
  issuedAt: '2026-12-07T09:00:00.000Z',
  replacedAt: null,
  revokedAt: null,
  revokedReason: null,
  lastHelloAt: ago(30_000),
  lastPushAt: ago(20_000),
  clockSkewSeconds: 2,
  appVersion: '1.0.0',
  appBuild: 1,
  contractVersion: 15,
  ...over,
});

const figures = (businessDate: number, bills: number, netMinor: number, over: Partial<DayFigures> = {}): DayFigures => ({
  businessDate,
  bills,
  billedMinor: netMinor,
  refundsMinor: 0,
  netMinor,
  taxMinor: Math.round(netMinor / 21),
  paymentsByKind: { CASH: netMinor },
  billsByType: { DINE_IN: bills },
  series: [{ seriesId: 's1', highestNumber: bills, bills }],
  facts: { invoices: bills, invoice_lines: bills * 4 },
  ...over,
});

const check = (businessDate: number, phone: DayFigures, server: DayFigures, match: boolean): FigureCheck => ({
  businessDate,
  match,
  phone,
  server,
  checkedAt: '2026-12-12T18:00:00.000Z',
});

const detail = (over: Partial<RestaurantDetail> = {}): RestaurantDetail => ({
  ...summary(),
  devices: [device()],
  figureChecks: [check(20261212, figures(20261212, 41, 1834500), figures(20261212, 41, 1834500), true)],
  parked: [],
  erasedAt: null,
  erasedBy: null,
  ...over,
});

const ok = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ success: true, data }), { status, headers: { 'content-type': 'application/json' } });
const paged = (items: unknown[]) => ok({ items, total: items.length, page: 1, limit: 50 });

interface Call {
  method: string;
  path: string;
  query: URLSearchParams;
  body: Record<string, unknown> | undefined;
}
let calls: Call[];
let answer: (c: Call) => Response;

beforeEach(() => {
  window.sessionStorage.clear();
  window.sessionStorage.setItem('eia.accessToken', 'access-1');
  calls = [];
  push.mockReset();
  params = { id: '' };
  answer = () => paged([]);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const u = new URL(url);
      const call = {
        method: init.method ?? 'GET',
        path: u.pathname,
        query: u.searchParams,
        body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined,
      };
      calls.push(call);
      // The store page's Sales card (W2) asks for a section: the shared cases' answer.
      const analytics = /\/analytics\/([a-z]+)$/.exec(call.path);
      if (analytics) return ok(caseAnswer(analytics[1] as Section));
      return answer(call);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const rowsOf = async () => {
  const table = await screen.findByRole('table');
  return within(table).getAllByRole('row').slice(1);
};
const section = (name: string) =>
  screen.getByRole('heading', { level: 2, name }).closest('[data-section]') as HTMLElement;
const bodyRows = (el: HTMLElement) => within(el).getAllByRole('row').slice(1);

describe('the stores list', () => {
  it('the restaurants list shows its seven columns with their badges', async () => {
    answer = () =>
      paged([
        summary(),
        summary({
          id: 's2',
          name: 'Zest Cafe',
          owner: { userId: 'u2', name: 'Ravi K', phone: null, email: 'owner@zest.in' },
          tenant: { id: 't2', name: 'Zest Foods' },
          uploadStatus: 'STOPPED',
          figures: { checked: 7, mismatched: 2 },
        }),
        summary({
          id: '0193a999-0000-7000-8000-000000000009',
          name: '',
          status: 'ERASED',
          uploadStatus: 'ERASED',
          erasedBy: 'OWNER',
          erasedAt: '2026-12-10T10:00:00.000Z',
          dataFrom: null,
          dataTo: null,
          last30: { bills: 0, netMinor: 0 },
          figures: { checked: 0, mismatched: 0 },
        }),
        summary({
          id: 's4',
          name: 'Old Phone Diner',
          uploader: { ...summary().uploader!, status: 'REPLACED' },
          figures: { checked: 3, mismatched: 1 },
          last30: { bills: 1, netMinor: -50050 },
        }),
      ]);
    renderWithProviders(<RestaurantsPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Stores' })).toBeInTheDocument();
    expect(screen.getByText('Stores whose phone sends its sales to Eatinsta.')).toBeInTheDocument();
    const table = await screen.findByRole('table');
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      'Store',
      'Owner',
      'Workspace',
      'Upload',
      'Last upload',
      'Last 30 days',
      'Figures',
    ]);
    const [a, b, c, d] = await rowsOf();

    expect(within(a!).getByRole('link', { name: 'Eatinsta Test' })).toHaveAttribute('href', `/restaurants/${STORE}`);
    expect(within(a!).getByText('Asha Rao')).toBeInTheDocument();
    expect(within(a!).getByText('+91 99999 00001').className).toContain('text-fg-muted');
    expect(within(a!).getByText('On').className).toContain('text-success');
    expect(within(a!).getByText('just now')).toBeInTheDocument();
    expect(within(a!).getByText('41 bills · ₹18,345.00')).toBeInTheDocument();
    expect(within(a!).getByText('Figures match').className).toContain('text-success');

    expect(within(b!).getByText('owner@zest.in').className).toContain('text-fg-muted');
    expect(within(b!).getByText('Zest Foods')).toBeInTheDocument();
    expect(within(b!).getByText('Stopped').className).toContain('text-warning');
    expect(within(b!).getByText('2 days differ').className).toContain('text-danger');

    // An erased store keeps its row: a dash for its name, who erased it, nothing checked.
    expect(within(c!).getAllByRole('cell')[0]!.textContent).toBe('—');
    expect(within(c!).getByText('Erased by owner').className).toContain('text-warning');
    expect(within(c!).getByText('Not checked').className).toContain('text-fg-muted');
    expect(within(c!).getByText('0 bills · ₹0.00')).toBeInTheDocument();

    expect(within(d!).getByText('Replaced').className).toContain('text-fg-muted');
    expect(within(d!).getByText('1 day differs').className).toContain('text-danger');
    expect(within(d!).getByText('1 bill · −₹500.50')).toBeInTheDocument();

    for (const row of [a, b, c, d]) {
      for (const cell of within(row!).getAllByRole('cell')) expect(cell.textContent!.trim()).not.toBe('');
      expect(row!.textContent).not.toMatch(/null|undefined|NaN/);
    }

    // The whole row opens the store.
    await userEvent.setup().click(within(b!).getByText('Zest Foods'));
    expect(push).toHaveBeenCalledWith('/restaurants/s2');
  });

  // The server sorts this list by `lastUploadAt` = the latest push of ANY of the
  // store's phones. The column used to read `uploader.lastPushAt`, so a store
  // whose uploader was replaced (M2a-R18) sat at the top of "latest upload
  // first" with a dash or an older time in the cell, and disagreed with the
  // same store's Insights subtitle (the websites' security review, finding 2).
  it("Last upload is the store's latest upload, not the uploading phone's own", async () => {
    answer = () =>
      paged([
        // The phone that pushed last has been replaced, so there is no uploader.
        summary({ id: 'r1', name: 'Replaced Phone Diner', uploader: null, lastUploadAt: ago(90_000) }),
        // The new phone has pushed nothing yet; the replaced one pushed 3 h ago.
        summary({
          id: 'r2',
          name: 'New Phone Diner',
          uploader: { ...summary().uploader!, lastPushAt: null, clockSkewSeconds: null },
          lastUploadAt: ago(3 * 3600_000),
        }),
        // Nothing has ever been uploaded: a dash, as before.
        summary({ id: 'r3', name: 'Silent Diner', uploader: null, lastUploadAt: null }),
      ]);
    renderWithProviders(<RestaurantsPage />);
    const [r1, r2, r3] = await rowsOf();

    const upload = (row: HTMLElement) => within(row).getAllByRole('cell')[4]!.textContent;
    expect(upload(r1!)).toContain('1 min ago');
    expect(upload(r2!)).toContain('3 h ago');
    expect(upload(r3!)).toBe('—');
  });

  it('the search and the status filter reach the API as q and status', async () => {
    const user = userEvent.setup();
    renderWithProviders(<RestaurantsPage />);
    const list = () => calls.filter((c) => c.path === '/v1/platform/restaurants');
    await waitFor(() => expect(list()).toHaveLength(1));
    expect(list()[0]!.query.get('status')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Search stores' })).toHaveAttribute('placeholder', 'Search stores…');
    await user.click(screen.getByRole('button', { name: /^Filters/ }));
    expect(within(screen.getByRole('tablist', { name: 'Status' })).getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'All',
      'Active',
      'Erased',
    ]);

    await user.type(screen.getByRole('textbox', { name: 'Search stores' }), 'zest');
    await waitFor(() => expect(list().at(-1)!.query.get('q')).toBe('zest'));
    await user.click(screen.getByRole('button', { name: /^Filters/ }));
    await user.click(screen.getByRole('tab', { name: 'Erased' }));
    await waitFor(() => expect(list().at(-1)!.query.get('status')).toBe('ERASED'));
    expect(list().at(-1)!.query.get('q')).toBe('zest');
    await user.click(screen.getByRole('tab', { name: 'Active' }));
    await waitFor(() => expect(list().at(-1)!.query.get('status')).toBe('ACTIVE'));
    await user.click(screen.getByRole('tab', { name: 'All' }));
    await waitFor(() => expect(list().at(-1)!.query.get('status')).toBeNull());
    expect(list().at(-1)!.query.get('page')).toBe('1');
    expect(list().at(-1)!.query.get('limit')).toBe('50');
  });

  it('an empty list says so; an empty search offers to clear it', async () => {
    const user = userEvent.setup();
    renderWithProviders(<RestaurantsPage />);
    expect(await screen.findByText('No stores yet')).toBeInTheDocument();
    expect(screen.getByText('A store appears here after its phone first sends sales.')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Search stores' }), 'nobody');
    expect(await screen.findByText('No stores match “nobody”')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByRole('textbox', { name: 'Search stores' })).toHaveValue('');
  });
});

describe("a store's page", () => {
  it('a skewed uploader shows Clock off; a scrubbed field shows its danger badge', async () => {
    const skew = -3 * 3600 - 120;
    answer = (c) =>
      c.path === '/v1/platform/restaurants'
        ? paged([summary({ uploader: { ...summary().uploader!, clockSkewSeconds: skew } })])
        : ok(
            detail({
              uploader: { ...summary().uploader!, clockSkewSeconds: skew },
              devices: [device({ clockSkewSeconds: skew, rowsScrubbed: 3 })],
            }),
          );

    // The list: Clock off beside the last upload.
    const list = renderWithProviders(<RestaurantsPage />);
    const [row] = await rowsOf();
    expect(within(row!).getByText('Clock off 3 h').className).toContain('text-warning');
    list.unmount();

    // The page: the uploader's state, and the device that sent fields it should not.
    params = { id: STORE };
    renderWithProviders(<RestaurantPage />);
    await screen.findByRole('heading', { level: 1, name: 'Eatinsta Test' });
    const facts = section('This store');
    expect(within(facts).getByText('Clock off 3 h').className).toContain('text-warning');
    const devices = section('Devices');
    const [d] = bodyRows(devices);
    expect(within(d!).getByText('Sent 3 fields it should not').className).toContain('text-danger');
    expect(within(d!).getByText('Clock off 3 h')).toBeInTheDocument();
  });

  it('the store page shows its cards, its devices and a link to the install', async () => {
    params = { id: STORE };
    answer = () =>
      ok(
        detail({
          // The replaced phone pushed last: the store's page says the STORE's
          // last upload, as the list does; each phone's own push is in Devices.
          uploader: { ...summary().uploader!, lastPushAt: '2026-12-08T08:00:00.000Z' },
          lastUploadAt: '2026-12-12T12:30:00.000Z',
          devices: [
            device(),
            device({
              syncDeviceId: SD0,
              deviceId: '0193b222-0000-7000-8000-0000000000aa',
              installId: 'i0000000-0000-7000-8000-0000000000aa',
              status: 'REPLACED',
              replacedAt: '2026-12-08T09:00:00.000Z',
              receivedMark: 900,
              rowsReceived: 950,
              lastHelloAt: null,
              lastPushAt: null,
              clockSkewSeconds: null,
              appVersion: null,
              appBuild: null,
            }),
          ],
        }),
      );
    renderWithProviders(<RestaurantPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Eatinsta Test' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'This store',
      'Devices',
      'Figures check',
      'Parked rows',
      'Sales',
    ]);
    const facts = section('This store');
    expect(facts).toHaveTextContent(STORE);
    expect(facts).toHaveTextContent('Asha Rao');
    expect(within(facts).getByText('On').className).toContain('text-success');
    expect(within(facts).getByText('Figures match')).toBeInTheDocument();
    expect(facts).toHaveTextContent('1 Dec 2026 – 12 Dec 2026');
    expect(within(facts).getByText('Last upload').nextElementSibling).toHaveTextContent(formatDateTime('2026-12-12T12:30:00.000Z'));
    expect(within(facts).getByText('Last hello').nextElementSibling).toHaveTextContent(formatDateTime(summary().uploader!.lastHelloAt));

    const devices = section('Devices');
    const [a, b] = bodyRows(devices);
    expect(within(a!).getByRole('link', { name: 'Install' })).toHaveAttribute('href', `/installs/${INSTALL}`);
    expect(within(a!).getByText('Active').className).toContain('text-success');
    expect(within(a!).getByText('Uploader')).toBeInTheDocument();
    expect(a!.textContent).toContain('17480');
    expect(a!.textContent).toContain('18234');
    expect(within(a!).getByText('1.0.0 (1)')).toBeInTheDocument();
    expect(within(b!).getByText('Replaced').className).toContain('text-fg-muted');
    expect(within(b!).getByRole('link', { name: 'Install' })).toHaveAttribute('href', '/installs/i0000000-0000-7000-8000-0000000000aa');
    for (const row of [a, b]) {
      // Every cell says something, but the last: the row's actions button (an icon with a name).
      const cells = within(row!).getAllByRole('cell');
      for (const cell of cells.slice(0, -1)) expect(cell.textContent!.trim()).not.toBe('');
      expect(within(cells.at(-1)!).getByRole('button', { name: /^Actions for phone / })).toBeInTheDocument();
      expect(row!.textContent).not.toMatch(/null|undefined|NaN/);
    }

    // The Sales card (W2) shows the store's Overview by default.
    expect(await within(section('Sales')).findByText('Net sales')).toBeInTheDocument();
  });

  it('erase asks first, then shows Erased by us with the ID and dates kept', async () => {
    const user = userEvent.setup();
    params = { id: STORE };
    let current: RestaurantDetail = detail();
    answer = (c) => {
      if (c.path.endsWith('/erase')) {
        current = {
          ...current,
          name: '',
          status: 'ERASED',
          uploadStatus: 'ERASED',
          dataFrom: null,
          dataTo: null,
          last30: { bills: 0, netMinor: 0 },
          figures: { checked: 0, mismatched: 0 },
          figureChecks: [],
          parked: [],
          devices: current.devices.map((d) => ({
            ...d,
            receivedMark: 0,
            rowsReceived: 0,
            rowsScrubbed: 0,
            rowsParked: 0,
            appVersion: null,
            appBuild: null,
            clockSkewSeconds: null,
            lastHelloAt: null,
            lastPushAt: null,
          })),
          uploader: { ...current.uploader!, appVersion: null, appBuild: null, clockSkewSeconds: null, lastHelloAt: null, lastPushAt: null },
          erasedAt: '2026-12-12T10:00:00.000Z',
          erasedBy: 'ADMIN',
        };
        return ok(current);
      }
      return ok(current);
    };
    renderWithProviders(<RestaurantPage />);
    await screen.findByRole('heading', { level: 1, name: 'Eatinsta Test' });

    await user.click(screen.getByRole('button', { name: 'Erase sales data' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(
      "Erase every sale, bill and list this store's phone sent? The store's ID and the dates stay. The phone stops sending until its owner turns sales on again.",
    );
    expect(calls.some((c) => c.path.endsWith('/erase'))).toBe(false);
    await user.click(within(dialog).getByRole('button', { name: 'Erase sales data' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const post = calls.find((c) => c.path.endsWith('/erase'))!;
    expect(post.method).toBe('POST');
    expect(post.path).toBe(`/v1/platform/restaurants/${STORE}/erase`);
    expect(post.body).toEqual({});

    expect(await screen.findByRole('heading', { level: 1, name: 'Store 0193a111' })).toBeInTheDocument();
    const facts = section('This store');
    expect(within(facts).getByText('Erased by us').className).toContain('text-warning');
    // The ID and the dates stay.
    expect(facts).toHaveTextContent(STORE);
    expect(within(facts).getByText('Adopted').nextElementSibling!.textContent).not.toBe('—');
    expect(within(facts).getByText('Erased on').nextElementSibling!.textContent).not.toBe('—');
    expect(within(facts).getByText('Erased on').nextElementSibling).toHaveTextContent('by us');
    expect(screen.queryByRole('button', { name: 'Erase sales data' })).toBeNull();
    expect(section('Figures check')).toHaveTextContent('No figure checks');
  });

  it('the figure checks show phone and Eatinsta side by side, mismatches first', async () => {
    params = { id: STORE };
    answer = () =>
      ok(
        detail({
          figures: { checked: 4, mismatched: 2 },
          figureChecks: [
            check(20261212, figures(20261212, 41, 1834500), figures(20261212, 41, 1834500), true),
            check(20261211, figures(20261211, 40, 1790000), figures(20261211, 39, 1752000), false),
            check(20261210, figures(20261210, 38, 1700000), figures(20261210, 38, 1700000), true),
            // Totals equal, one fact count short: still a mismatch, and it says where.
            check(
              20261209,
              figures(20261209, 30, 1200000),
              figures(20261209, 30, 1200000, { facts: { invoices: 30, invoice_lines: 119 } }),
              false,
            ),
          ],
        }),
      );
    renderWithProviders(<RestaurantPage />);
    await screen.findByRole('heading', { level: 1, name: 'Eatinsta Test' });

    const card = section('Figures check');
    expect(within(card).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Date', 'Match', 'Phone', 'Eatinsta']);
    const rows = bodyRows(card);
    expect(rows.map((r) => within(r).getAllByRole('cell')[0]!.textContent)).toEqual([
      '11 Dec 2026',
      '9 Dec 2026',
      '12 Dec 2026',
      '10 Dec 2026',
    ]);
    const [first, second, third] = rows;
    expect(within(first!).getByText('Differs').className).toContain('text-danger');
    const cells = within(first!).getAllByRole('cell');
    expect(cells[2]!.textContent).toBe('40 bills · ₹17,900.00');
    expect(cells[3]!.textContent).toBe('39 bills · ₹17,520.00');
    expect(within(first!).getByText('in bills, billed, net, tax, payments, order types, series, fact counts')).toBeInTheDocument();
    expect(within(second!).getByText('in fact counts')).toBeInTheDocument();
    expect(within(third!).getByText('Matches').className).toContain('text-success');
    expect(within(section('This store')).getByText('2 days differ')).toBeInTheDocument();
  });

  it('parked rows show counts by reason, never a row', async () => {
    params = { id: STORE };
    answer = () =>
      ok(
        detail({
          parked: [
            { reason: 'OTHER_RESTAURANT', count: 2 },
            { reason: 'missing column', count: 1 },
            // Whatever else a server might add, the page shows the reason and the count only.
            { reason: 'unstorable text', count: 4, row: { v: { name: 'Priya Customer' } } } as never,
          ],
        }),
      );
    const { container } = renderWithProviders(<RestaurantPage />);
    await screen.findByRole('heading', { level: 1, name: 'Eatinsta Test' });

    const card = section('Parked rows');
    expect(within(card).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Reason', 'Rows']);
    expect(bodyRows(card).map((r) => within(r).getAllByRole('cell').map((c) => c.textContent))).toEqual([
      ['unstorable text', '4'],
      ['OTHER_RESTAURANT', '2'],
      ['missing column', '1'],
    ]);
    expect(container.textContent).not.toContain('Priya Customer');
  });

  it('no parked rows says so, in the same card', async () => {
    params = { id: STORE };
    answer = () => ok(detail());
    renderWithProviders(<RestaurantPage />);
    await screen.findByRole('heading', { level: 1, name: 'Eatinsta Test' });
    expect(section('Parked rows')).toHaveTextContent('No parked rows');
  });

  it('revoking a device asks first, then shows Revoked; a revoked uploader shows Stopped', async () => {
    const user = userEvent.setup();
    params = { id: STORE };
    let current: RestaurantDetail = detail();
    answer = (c) => {
      if (c.path.endsWith('/revoke')) {
        current = {
          ...current,
          uploadStatus: 'STOPPED',
          uploader: { ...current.uploader!, status: 'REVOKED' },
          devices: [device({ status: 'REVOKED', revokedAt: '2026-12-12T10:00:00.000Z', revokedReason: 'REVOKED_BY_ADMIN' })],
        };
      }
      return ok(current);
    };
    renderWithProviders(<RestaurantPage />);
    await screen.findByRole('heading', { level: 1, name: 'Eatinsta Test' });

    const [row] = bodyRows(section('Devices'));
    await user.click(within(row!).getByRole('button', { name: `Actions for phone ${DEVICE.slice(0, 8)}` }));
    await user.click(await screen.findByRole('menuitem', { name: 'Revoke' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(
      "Revoke this phone's sales token? It sends nothing more until its owner sets it up again from the app.",
    );
    expect(calls.some((c) => c.path.endsWith('/revoke'))).toBe(false);
    await user.click(within(dialog).getByRole('button', { name: 'Revoke' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const post = calls.find((c) => c.path.endsWith('/revoke'))!;
    expect(post.method).toBe('POST');
    expect(post.path).toBe(`/v1/platform/restaurants/${STORE}/devices/${SD1}/revoke`);
    expect(post.body).toEqual({});

    const [after] = bodyRows(section('Devices'));
    await waitFor(() => expect(within(after!).getByText('Revoked').className).toContain('text-danger'));
    expect(within(after!).getByText('by us')).toBeInTheDocument();
    expect(within(section('This store')).getByText('Stopped').className).toContain('text-warning');
    // A revoked phone has nothing left to revoke.
    await user.click(within(after!).getByRole('button', { name: `Actions for phone ${DEVICE.slice(0, 8)}` }));
    expect(await screen.findByRole('menuitem', { name: 'Open install' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Revoke' })).toBeNull();
  });

  it('a store the server does not know shows the error in the same frame', async () => {
    params = { id: 'nope' };
    answer = () =>
      new Response(JSON.stringify({ success: false, code: 'NOT_FOUND', message: 'Restaurant not found' }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      });
    renderWithProviders(<RestaurantPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Restaurant not found');
    expect(screen.getByRole('heading', { level: 1, name: 'Store' })).toBeInTheDocument();
  });
});

describe("an install's page", () => {
  const installDetail = (over: Partial<InstallDetail> = {}): InstallDetail => ({
    id: INSTALL,
    appInstallId: '6f1c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b',
    key: { id: 'k1', shortName: 'EIK-008J', status: 'ACTIVE' },
    restaurantId: STORE,
    restaurantName: 'Eatinsta Test',
    ownerPhone: '+919999900001',
    verification: 'PHONE',
    verifiedPhone: '+919999900001',
    verifiedEmail: null,
    verifiedAt: '2026-11-30T09:00:00.000Z',
    appVersion: '1.0.0',
    appBuild: 1,
    platform: 'ANDROID',
    osVersion: '15',
    deviceModel: 'realme RMX3660',
    firstCheckInAt: '2026-11-29T09:00:00.000Z',
    lastCheckInAt: ago(20_000),
    checkInCount: 14,
    reportedFirstSeenAt: null,
    reportedLastUsedAt: null,
    clockSkewSeconds: 2,
    counts: {},
    consentVersion: '2026-12-07',
    reportedConsentedAt: null,
    consentWithdrawnAt: null,
    erasedByAdminAt: null,
    syncRestaurant: { id: STORE, name: 'Eatinsta Test', status: 'ACTIVE' },
    checkIns: [],
    ...over,
  });

  it('an install with a store links to it', async () => {
    params = { id: INSTALL };
    answer = () => ok(installDetail());
    const view = renderWithProviders(<InstallPage />);
    await screen.findByRole('heading', { level: 1, name: 'Eatinsta Test' });
    const facts = section('This install');
    expect(within(facts).getByText('Store')).toBeInTheDocument();
    expect(within(facts).getByRole('link', { name: 'Eatinsta Test' })).toHaveAttribute('href', `/restaurants/${STORE}`);
    view.unmount();

    // An erased store is still linked, by its ID; an install with no store has no Store row.
    answer = () => ok(installDetail({ syncRestaurant: { id: STORE, name: '', status: 'ERASED' } }));
    const erased = renderWithProviders(<InstallPage />);
    await screen.findByRole('heading', { level: 1, name: 'Eatinsta Test' });
    expect(within(section('This install')).getByRole('link', { name: 'Store 0193a111' })).toHaveAttribute(
      'href',
      `/restaurants/${STORE}`,
    );
    erased.unmount();

    answer = () => ok(installDetail({ syncRestaurant: null }));
    renderWithProviders(<InstallPage />);
    await screen.findByRole('heading', { level: 1, name: 'Eatinsta Test' });
    expect(within(section('This install')).queryByText('Store')).toBeNull();
  });
});

describe('the admin itself', () => {
  // vitest runs from the repository's root (package.json's own directory).
  const root = (p: string) => path.join(process.cwd(), p);
  const json = (p: string) => JSON.parse(readFileSync(root(p), 'utf8')) as Record<string, unknown>;

  it('the admin builds and runs on Next 16.4.6', () => {
    const pkg = json('package.json') as { dependencies: Record<string, string>; devDependencies: Record<string, string> };
    expect(pkg.dependencies.next).toBe('16.4.6');
    expect(pkg.devDependencies['eslint-config-next']).toBe('16.4.6');
    const lock = json('package-lock.json') as { packages: Record<string, { version: string }> };
    expect(lock.packages['node_modules/next']!.version).toBe('16.4.6');
    expect(lock.packages['node_modules/eslint-config-next']!.version).toBe('16.4.6');
    expect((json('node_modules/next/package.json') as { version: string }).version).toBe('16.4.6');
  });

  it("the rail follows Callvcal's order, and the landing page is the Overview", () => {
    expect(NAV.map((e) => e.label)).toEqual([
      'Overview',
      'Business management',
      'User management',
      'Store management',
      'Subscriptions',
      'Live Operations',
      'Sales & Analytics',
      'System Health',
      'Admin Management',
    ]);
    expect(itemsFor(['stores', 'installs', 'keys']).map((n) => [n.href, n.label])).toEqual([
      ['/restaurants', 'Stores'],
      ['/installs', 'Installs'],
      ['/keys', 'Activation keys'],
      ['/live', 'Live Operations'],
    ]);
    expect(readFileSync(root('src/app/page.tsx'), 'utf8')).toContain("redirect('/overview')");
  });

  it('raw HTML is a lint error (react/no-danger)', async () => {
    const { ESLint } = await import('eslint');
    const eslint = new ESLint({ cwd: root('') });
    const config = (await eslint.calculateConfigForFile(root('src/app/(app)/restaurants/page.tsx'))) as {
      rules: Record<string, unknown[]>;
    };
    expect(config.rules['react/no-danger']![0]).toBe(2);
    const [result] = await eslint.lintText('export const X = () => <div dangerouslySetInnerHTML={{ __html: "x" }} />;\n', {
      filePath: root('src/components/probe.tsx'),
    });
    expect(result!.messages.map((m) => [m.ruleId, m.severity])).toContainEqual(['react/no-danger', 2]);
  }, 30_000);
});

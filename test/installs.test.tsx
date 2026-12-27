// Installs: the installs table (a key's page lists them) and its nine columns, counts of any
// name, the clock and erase states, an install's page (erase, its consent record, its check-ins),
// and a key's page listing only that key's installs. The installs list itself is gone: a store's
// page lists its phones (Offline store management, 2026-12-07).

import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from './utils';
import InstallPage from '@/app/(app)/installs/[id]/page';
import KeyPage from '@/app/(app)/keys/[id]/page';
import { CountsCell } from '@/components/installs/counts-cell';
import { InstallsTable } from '@/components/installs/installs-table';
import { deviceFacts } from '@/lib/device';
import type { InstallDetail, InstallSummary, KeyDetail } from '@/lib/api/types';

const push = vi.fn();
let params: { id: string } = { id: '' };
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push }),
  usePathname: () => '/installs',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => params,
}));

const KEY_A = 'k0000000-0000-7000-8000-00000000000a';
const KEY_B = 'k0000000-0000-7000-8000-00000000000b';
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

const install = (over: Partial<InstallSummary> = {}): InstallSummary => ({
  id: 'i0000000-0000-7000-8000-000000000001',
  appInstallId: '6f1c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b',
  key: { id: KEY_A, shortName: 'EIK-008J', status: 'ACTIVE', deactivated: false },
  restaurantId: '0193a111-0000-7000-8000-000000000001',
  restaurantName: 'Eatinsta Test',
  ownerPhone: '+919999900001',
  verification: 'PHONE',
  verifiedPhone: '+919999900001',
  verifiedEmail: null,
  verifiedAt: '2026-11-30T09:00:00.000Z',
  appVersion: '1.0.0',
  appBuild: 1,
  clientApp: 'EatInsta POS IQ',
  platform: 'ANDROID',
  osVersion: '15',
  deviceModel: 'realme RMX3660',
  device: {
    kind: 'PHONE',
    cpu: 'arm64-v8a',
    ramMb: 7600,
    storageTotalMb: 112_000,
    storageFreeMb: 54_000,
    screenWidthPx: 1080,
    screenHeightPx: 2412,
    screenInches: 6.4,
    language: 'en-IN',
    timezone: 'Asia/Kolkata',
    batteryPercent: 64,
    charging: true,
    network: 'WIFI',
    carrier: 'Airtel',
    installedFrom: 'com.android.vending',
    securityPatch: '2026-11-05',
    printer: { connection: 'BLUETOOTH', name: 'Counter', paperMm: 80 },
  },
  place: { ip: '49.36.10.1', country: 'IN', region: 'Maharashtra', city: 'Pune' },
  firstCheckInAt: '2026-11-29T09:00:00.000Z',
  lastCheckInAt: ago(20_000),
  checkInCount: 14,
  reportedFirstSeenAt: '2026-11-29T08:55:00.000Z',
  reportedLastUsedAt: '2026-11-30T08:59:00.000Z',
  clockSkewSeconds: 2,
  counts: { menu_items: 16, team_members: 3, devices: 1, bills_7d: 42 },
  consentVersion: '2026-12-01',
  reportedConsentedAt: '2026-11-29T08:56:00.000Z',
  consentWithdrawnAt: null,
  erasedByAdminAt: null,
  ...over,
});

const ERASED: Partial<InstallSummary> = {
  restaurantId: null,
  restaurantName: null,
  ownerPhone: null,
  osVersion: null,
  deviceModel: null,
  device: null,
  place: null,
  reportedFirstSeenAt: null,
  reportedLastUsedAt: null,
  clockSkewSeconds: null,
  counts: {},
  verification: 'NONE',
  verifiedPhone: null,
  verifiedEmail: null,
  verifiedAt: null,
};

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
      return answer(call);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const rowsOf = async () => {
  const table = await screen.findByRole('table');
  return within(table).getAllByRole('row').slice(1);
};

describe('the installs table', () => {
  it('the installs table shows the nine columns with their badges', async () => {
    const rows = [
        install(),
        install({
          id: 'i2',
          key: { id: KEY_B, shortName: 'EIK-K2QM', status: 'REVOKED', deactivated: false },
          restaurantName: 'Zest Cafe',
          ownerPhone: '+919900011122',
          verification: 'GOOGLE',
          verifiedPhone: null,
          verifiedEmail: 'owner@zest.in',
        }),
        install({ id: 'i3', verification: 'NONE', verifiedPhone: null, verifiedAt: null }),
    ];
    renderWithProviders(<InstallsTable installs={rows} />);

    const table = await screen.findByRole('table');
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      'Business',
      'Owner',
      'Verified',
      'Key',
      'App',
      'Version',
      'Device',
      'Last check-in',
      'Counts',
    ]);
    // "Store" in every text a user reads (the owner's answer (a), M2a-R37).
    expect(document.body.textContent).not.toMatch(/restaurant/i);
    const [a, b, c] = await rowsOf();
    expect(within(a!).getByRole('link', { name: 'Eatinsta Test' })).toHaveAttribute('href', '/installs/i0000000-0000-7000-8000-000000000001');
    expect(within(a!).getByText('+91 99999 00001', { selector: 'span.block' })).toBeInTheDocument();
    const sms = within(a!).getByText('Verified · phone');
    expect(sms.className).toContain('text-success');
    expect(within(a!).getByText('1.0.0 (1)')).toBeInTheDocument();
    expect(within(a!).getByText('realme RMX3660')).toBeInTheDocument();
    expect(within(a!).getByText('Android 15')).toBeInTheDocument();
    expect(within(a!).getByText('just now')).toBeInTheDocument();
    // An active key shows its name only; a revoked one also says so.
    expect(within(a!).queryByText('Active')).toBeNull();
    expect(within(b!).getByText('Verified · Google')).toBeInTheDocument();
    expect(within(b!).getByText('owner@zest.in').className).toContain('text-fg-muted');
    expect(within(b!).getByText('Revoked').className).toContain('text-danger');
    expect(within(b!).getByRole('link', { name: 'EIK-K2QM' })).toHaveAttribute('href', `/keys/${KEY_B}`);
    expect(within(c!).getByText('Not verified').className).toContain('text-fg-muted');

    // The whole row opens the install.
    await userEvent.setup().click(within(a!).getByText('Android 15'));
    expect(push).toHaveBeenCalledWith('/installs/i0000000-0000-7000-8000-000000000001');
  });

  it('counts show whatever names the server sends, sorted, three and "+n more"', () => {
    const { container, rerender } = renderWithProviders(
      <CountsCell counts={{ team_members: 3, menu_items: 16, zz_new_count: 7, bills_7d: 42, devices: 1 }} />,
    );
    const pairs = [...container.querySelectorAll('[data-count]')].map((e) => e.textContent);
    expect(pairs).toEqual(['bills_7d 42', 'devices 1', 'menu_items 16']);
    expect(container).toHaveTextContent('+2 more');
    rerender(<CountsCell counts={{ kot_open: 2 }} />);
    expect([...container.querySelectorAll('[data-count]')].map((e) => e.textContent)).toEqual(['kot_open 2']);
    expect(container).not.toHaveTextContent('more');
    rerender(<CountsCell counts={{}} />);
    expect(container.textContent).toBe('—');
  });

  it('a clock skew over ten minutes shows Clock off with its size', async () => {
    renderWithProviders(
      <InstallsTable
        installs={[
          install({ id: 'a', clockSkewSeconds: 600 }),
          install({ id: 'b', clockSkewSeconds: -3 * 3600 - 120 }),
          install({ id: 'c', clockSkewSeconds: 2 * 86400 }),
          install({ id: 'd', clockSkewSeconds: 1500 }),
        ]}
      />,
    );
    const [a, b, c, d] = await rowsOf();
    expect(within(a!).queryByText(/Clock off/)).toBeNull();
    const behind = within(b!).getByText('Clock off 3 h');
    expect(behind.className).toContain('text-warning');
    expect(within(c!).getByText('Clock off 2 d')).toBeInTheDocument();
    expect(within(d!).getByText('Clock off 25 min')).toBeInTheDocument();
  });

  it('an erased install shows dashes and Withdrawn, never empty strings', async () => {
    renderWithProviders(<InstallsTable installs={[install({ ...ERASED, consentWithdrawnAt: '2026-11-30T09:00:00.000Z' })]} />);
    const [row] = await rowsOf();
    expect(within(row!).getByText('Withdrawn').className).toContain('text-warning');
    expect(within(row!).getByText('Not verified')).toBeInTheDocument();
    // Every cell says something: a value, a badge or a dash.
    for (const cell of within(row!).getAllByRole('cell')) {
      expect(cell.textContent!.trim()).not.toBe('');
    }
    expect(within(row!).getAllByText('—').length).toBeGreaterThanOrEqual(4);
    expect(row!.textContent).not.toMatch(/null|undefined|NaN/);
  });
});

describe("an install's page", () => {
  const detail = (over: Partial<InstallDetail> = {}): InstallDetail => ({
    ...install(),
    checkIns: [
      { receivedAt: '2026-11-30T09:00:00.000Z', seq: 14, appVersion: '1.0.0', reportedLastUsedAt: '2026-11-30T08:59:00.000Z', counts: { menu_items: 16, bills_7d: 42 } },
      { receivedAt: '2026-11-30T03:00:00.000Z', seq: 13, appVersion: '1.0.0', reportedLastUsedAt: '2026-11-30T02:59:00.000Z', counts: { menu_items: 16, bills_7d: 39 } },
      { receivedAt: '2026-11-29T21:00:00.000Z', seq: 12, appVersion: '0.9.0', reportedLastUsedAt: null, counts: {} },
    ],
    ...over,
  });

  it("an install's page lists its check-ins, newest first", async () => {
    params = { id: 'i0000000-0000-7000-8000-000000000001' };
    // The server sends them newest first; the page keeps it so even if not.
    const d = detail();
    answer = () => ok({ ...d, checkIns: [d.checkIns[2], d.checkIns[0], d.checkIns[1]] });
    renderWithProviders(<InstallPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Eatinsta Test' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['This device', 'Device details', 'Counts', 'Check-ins']);
    const checkIns = screen.getByRole('heading', { level: 2, name: 'Check-ins' }).closest('[data-section]') as HTMLElement;
    const seqs = within(checkIns)
      .getAllByRole('row')
      .slice(1)
      .map((r) => within(r).getAllByRole('cell')[1]!.textContent);
    expect(seqs).toEqual(['14', '13', '12']);
    // Every InstallSummary field has a row; the phone's own dates say so.
    const facts = screen.getByRole('heading', { level: 2, name: 'This device' }).closest('[data-section]') as HTMLElement;
    expect(within(facts).getAllByText('as the device said').length).toBe(3);
    expect(within(facts).getByText('Business')).toBeInTheDocument();
    // "Store" in every text a user reads (the owner's answer (a), M2a-R37).
    expect(document.body.textContent).not.toMatch(/restaurant/i);
    expect(facts).toHaveTextContent('6f1c2e3a-4b5d-4e6f-8a7b-9c0d1e2f3a4b');
    expect(facts).toHaveTextContent('2026-12-01');
    // What the device said about itself, in words, and where it was (DB-IP's licence asks for its credit).
    const details = screen.getByRole('heading', { level: 2, name: 'Device details' }).closest('[data-section]') as HTMLElement;
    const said = within(details).getAllByRole('term').map((t) => [t.textContent, t.nextElementSibling?.textContent]);
    expect(said).toEqual([
      ['Last seen from', 'Pune, Maharashtra, India49.36.10.1approximate, from the IP · IP Geolocation by DB-IP'],
      ['Kind', 'Phone'],
      ['Processor', 'arm64-v8a'],
      ['Memory', '7.4 GB'],
      ['Storage', '53 GB free of 109 GB'],
      ['Screen', '1080 × 2412, 6.4 inches'],
      ['Security update', '2026-11-05'],
      ['Battery', '64%, charging'],
      ['Network', 'Wi-Fi'],
      ['Mobile operator', 'Airtel'],
      ['Language', 'English (India)'],
      ['Time zone', 'Asia/Kolkata'],
      ['Bill printer', 'Counter, Bluetooth, 80 mm'],
      ['Installed from', 'Google Play'],
    ]);
    const counts = screen.getByRole('heading', { level: 2, name: 'Counts' }).closest('[data-section]') as HTMLElement;
    expect(within(counts).getAllByRole('row').slice(1).map((r) => r.textContent)).toEqual([
      'bills_7d42',
      'devices1',
      'menu_items16',
      'team_members3',
    ]);
  });

  it('a device that said nothing about itself says why, and a PC reads as Windows', async () => {
    params = { id: 'i0000000-0000-7000-8000-000000000001' };
    answer = () => ok({ ...detail(), device: null, place: null, platform: 'WINDOWS', osVersion: '11 (26100)', deviceModel: 'Dell Inc. OptiPlex 7010' });
    renderWithProviders(<InstallPage />);
    expect(await screen.findByText('No device details')).toBeInTheDocument();
    expect(screen.getByText('Dell Inc. OptiPlex 7010, Windows 11 (26100)')).toBeInTheDocument();
  });

  it('a device that says little shows only that', () => {
    expect(deviceFacts({ ramMb: 16_300, storageTotalMb: 487_000, screenWidthPx: 1920, network: 'NONE', installedFrom: 'org.fdroid.fdroid', printer: { name: 'Till' } })).toEqual([
      { label: 'Memory', value: '16 GB' },
      { label: 'Storage', value: '476 GB' },
      { label: 'Network', value: 'None' },
      { label: 'Bill printer', value: 'Till' },
      { label: 'Installed from', value: 'org.fdroid.fdroid' },
    ]);
    expect(deviceFacts({ batteryPercent: 0, language: 'not a tag' })).toEqual([
      { label: 'Battery', value: '0%' },
      { label: 'Language', value: 'not a tag' },
    ]);
  });

  it('erase asks first, then shows the erased install with Erased by us and its consent record', async () => {
    const user = userEvent.setup();
    params = { id: 'i0000000-0000-7000-8000-000000000001' };
    let current: InstallDetail = detail();
    answer = (c) => {
      if (c.path.endsWith('/erase')) {
        current = { ...current, ...ERASED, erasedByAdminAt: '2026-11-30T10:00:00.000Z', checkIns: [] };
        return ok(current);
      }
      return ok(current);
    };
    renderWithProviders(<InstallPage />);
    await screen.findByRole('heading', { level: 1, name: 'Eatinsta Test' });

    await user.click(screen.getByRole('button', { name: 'Erase personal data' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(
      "Erase this device's business name, phone numbers, model and details, IP address, counts and history? The install and key IDs and the consent record stay, and the phone stops sending until its owner agrees again.",
    );
    expect(calls.some((c) => c.path.endsWith('/erase'))).toBe(false);
    await user.click(within(dialog).getByRole('button', { name: 'Erase personal data' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const post = calls.find((c) => c.path.endsWith('/erase'))!;
    expect(post.method).toBe('POST');
    expect(post.path).toBe('/v1/platform/installs/i0000000-0000-7000-8000-000000000001/erase');
    expect(post.body).toEqual({});

    expect(await screen.findByRole('heading', { level: 1, name: 'Device 6f1c2e3a' })).toBeInTheDocument();
    expect(screen.getByText('Erased by us').className).toContain('text-warning');
    // The consent record stays: its version and when the phone said it was given.
    const facts = screen.getByRole('heading', { level: 2, name: 'This device' }).closest('[data-section]') as HTMLElement;
    expect(facts).toHaveTextContent('2026-12-01');
    expect(within(facts).getByText('Consent given').nextElementSibling!.textContent).not.toBe('—');
    expect(screen.queryByRole('button', { name: 'Erase personal data' })).toBeNull();
    expect(screen.getByText('No check-ins kept')).toBeInTheDocument();
    expect(screen.getByText('History is kept 35 days, and an erase removes it.')).toBeInTheDocument();
  });
});

describe("a key's page", () => {
  it('the key page lists only its own installs', async () => {
    const key: KeyDetail = {
      id: KEY_A,
      shortName: 'EIK-008J',
      label: 'Eatinsta Test',
      phone: null,
      note: null,
      status: 'ACTIVE',
      origin: 'ADMIN',
      issuedAt: '2026-11-30T08:00:00.000Z',
      revokedAt: null,
      revokedReason: null,
      createdAt: '2026-11-30T08:00:00.000Z',
      installCount: 2,
      activeRestaurants: 1,
      lastCheckInAt: null,
      user: null,
      business: null,
      token: 'EIK1040G04926D25ASKQH2CTNEYCVQQFYTRE1R015H1DSBYDV24C94146G1C7024JZV6M82CKE0T4C818YCZX3H0TNP4ZRFDZZCQTD9X9RN3MACN62X42V9EM0KYY6B9ZXPYNA75KPAN14',
    };
    params = { id: KEY_A };
    answer = (c) => {
      if (c.path === `/v1/platform/activation-keys/${KEY_A}`) return ok(key);
      if (c.path === '/v1/platform/installs') {
        // The server filters; the page must ask for this key's installs only.
        return c.query.get('activationKeyId') === KEY_A
          ? paged([install(), install({ id: 'i9', restaurantName: 'Eatinsta Test (reinstall)' })])
          : paged([install({ id: 'other', restaurantName: 'Someone else' })]);
      }
      return paged([]);
    };
    renderWithProviders(<KeyPage />);

    const section = (await screen.findByRole('heading', { level: 2, name: 'Installs on this key' })).closest('[data-section]') as HTMLElement;
    await waitFor(() => expect(within(section).getAllByRole('row')).toHaveLength(3));
    expect(section).toHaveTextContent('Eatinsta Test (reinstall)');
    expect(section).not.toHaveTextContent('Someone else');
    const asked = calls.filter((c) => c.path === '/v1/platform/installs');
    expect(asked.length).toBeGreaterThan(0);
    for (const c of asked) expect(c.query.get('activationKeyId')).toBe(KEY_A);
  });
});

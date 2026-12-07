// The dashboard, Live Operations, Sales & Analytics and System Health.

import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonErr, jsonOk, pickOption, renderWithProviders } from './utils';
import AnalyticsPage from '@/app/(app)/analytics/page';
import HealthPage from '@/app/(app)/health/page';
import LivePage from '@/app/(app)/live/page';
import OverviewPage from '@/app/(app)/overview/page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/overview',
  useSearchParams: () => new URLSearchParams(),
}));

const kpi = (value: number) => ({ value, added: 2, delta: 10, series: Array.from({ length: 15 }, (_, i) => i) });
const windowed = (value: number) => ({ ...kpi(value), added: null });
const STATS = {
  days: 30,
  kpis: { businesses: kpi(12), users: kpi(34), staff: kpi(5), stores: kpi(6), bills: windowed(900), sales: windowed(12345600) },
  now: { storesOnline: 2, stores: 6, billsToday: 41, netTodayMinor: 1834500, phonesToday: 3, sessions: 4 },
  attention: { suspendedBusinesses: 0, blockedUsers: 0, stoppedStores: 0, silentStores: 2, mismatchedStores: 0 },
};
const points = [
  { from: 20261201, to: 20261201, value: 3 },
  { from: 20261202, to: 20261202, value: 5 },
];
const share = (name: string, value: number) => ({ key: name, name, value });
const top = (over: object) => ({ id: 's1', name: 'Spice Route', business: 'Spice Group', bills: 10, netMinor: 900000, ...over });
const BREAKDOWN = {
  businessesByStatus: [share('Active', 9), share('Trial', 3)],
  businessesByCategory: [],
  businessesByState: [],
  usersBySignIn: [share('Mobile', 30)],
  topStores: [top({}), top({ id: 's2', name: 'Chai Point', bills: 2, netMinor: 5000000 })],
};

let calls: Array<{ path: string; query: Record<string, string> }>;
let answers: Record<string, () => Response>;

beforeEach(() => {
  calls = [];
  answers = {
    '/v1/platform/overview': () => jsonOk(STATS),
    '/v1/platform/overview/series': () => jsonOk({ metric: 'stores', granularity: 'daily', points }),
    '/v1/platform/overview/breakdown': () => jsonOk(BREAKDOWN),
  };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const u = new URL(url);
      calls.push({ path: u.pathname, query: Object.fromEntries(u.searchParams) });
      return Promise.resolve((answers[u.pathname] ?? (() => jsonOk({})))());
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const asked = (path: string) => calls.filter((c) => c.path === path);

describe('Overview', () => {
  it('shows what the server counted, and only the attention rows that need any', async () => {
    renderWithProviders(<OverviewPage />);
    expect(await screen.findByText('Offline stores')).toBeInTheDocument();
    // Offline stores lead and are charted first; businesses are the online ones; no installs or keys figures.
    expect(screen.getAllByRole('button', { name: /Offline stores|All users|Bills|Net sales|Online businesses|Staff/ }).map((b) => b.textContent)).toHaveLength(6);
    expect(screen.getByText('Online businesses')).toBeInTheDocument();
    expect(screen.queryByText(/App installs|Active keys|Keys used by several stores/)).toBeNull();
    await waitFor(() => expect(asked('/v1/platform/overview/series')[0]!.query.metric).toBe('stores'));
    expect(screen.getByText('2 / 6')).toBeInTheDocument();
    expect(screen.getByText('Silent stores')).toBeInTheDocument();
    expect(screen.queryByText('Blocked users')).toBeNull();
  });

  it('picking a figure charts it, at the resolution asked', async () => {
    const user = userEvent.setup();
    renderWithProviders(<OverviewPage />);
    await user.click(await screen.findByRole('button', { name: /All users/ }));
    await waitFor(() => expect(asked('/v1/platform/overview/series').at(-1)!.query).toEqual({ metric: 'users', granularity: 'daily' }));
    await pickOption(user, screen.getByRole('combobox', { name: 'Chart resolution' }), 'Monthly');
    await waitFor(() => expect(asked('/v1/platform/overview/series').at(-1)!.query).toEqual({ metric: 'users', granularity: 'monthly' }));
  });

  it('the top stores are re-ranked by net sales', async () => {
    const user = userEvent.setup();
    renderWithProviders(<OverviewPage />);
    const order = () => screen.getAllByText(/^(Spice Route|Chai Point)$/).map((e) => e.textContent);
    await screen.findByText('Chai Point');
    expect(order()).toEqual(['Spice Route', 'Chai Point']);
    await pickOption(user, screen.getByRole('combobox', { name: 'Rank stores' }), 'By net sales');
    expect(order()).toEqual(['Chai Point', 'Spice Route']);
  });

  it('a failure offers a retry', async () => {
    answers['/v1/platform/overview'] = () => jsonErr('INTERNAL', 'Something broke', 500);
    renderWithProviders(<OverviewPage />);
    expect(await screen.findByRole('button', { name: /try again|retry/i })).toBeInTheDocument();
  });
});

describe('Live Operations', () => {
  it('says which stores are online and filters on the server', async () => {
    answers['/v1/platform/live-stores'] = () =>
      jsonOk({
        items: [
          { id: 's1', name: 'Spice Route', business: { id: 'b1', name: 'Spice Group' }, state: 'ONLINE', businessDate: 20261202, billsToday: 41, netTodayMinor: 1834500, phones: 2, lastUploadAt: new Date().toISOString() },
          { id: 's2', name: 'Chai Point', business: { id: 'b2', name: 'Chai Co' }, state: 'SILENT', businessDate: 20261202, billsToday: 0, netTodayMinor: 0, phones: 1, lastUploadAt: null },
        ],
        total: 2,
        page: 1,
        limit: 50,
        now: { online: 1, stores: 2, billsToday: 41, netTodayMinor: 1834500 },
      });
    const user = userEvent.setup();
    renderWithProviders(<LivePage />);
    const row = (await screen.findByText('Spice Route')).closest('tr')!;
    expect(within(row).getByText('Online')).toBeInTheDocument();
    expect(within(screen.getByText('Chai Point').closest('tr')!).getByText('Never')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Search stores' }), 'chai');
    await waitFor(() => expect(asked('/v1/platform/live-stores').at(-1)!.query.q).toBe('chai'));
  });
});

describe('Sales & Analytics', () => {
  it('shows the 30-day figures and a chart each, never two scales on one', async () => {
    answers['/v1/platform/analytics'] = () =>
      jsonOk({
        last30: { netMinor: 12345600, bills: 900, averageBillMinor: 13717, storesSelling: 4, stores: 6 },
        sales: points,
        bills: points,
        growth: [{ from: 20261201, to: 20261231, businesses: 2, users: 9 }],
        salesByCategory: [share('Food & Beverage', 12345600)],
        topStores: BREAKDOWN.topStores,
      });
    renderWithProviders(<AnalyticsPage />);
    expect(await screen.findByText('4 / 6')).toBeInTheDocument();
    for (const name of ['Net sales', 'Bills', 'New businesses', 'New users']) expect(screen.getByRole('heading', { name })).toBeInTheDocument();
  });
});

describe('System Health', () => {
  it('says what is down, what is off, and how long the database took', async () => {
    answers['/v1/platform/health'] = () =>
      jsonOk({
        checkedAt: '2026-12-02T10:00:00.000Z',
        services: [
          { id: 'database', name: 'Database', state: 'OK', detail: 'PostgreSQL', latencyMs: 3 },
          { id: 'google', name: 'Google sign-in', state: 'OFF', detail: 'Not set up', latencyMs: null },
          { id: 'storage', name: 'Photos', state: 'DOWN', detail: 'Cannot write', latencyMs: null },
        ],
        server: { environment: 'development', startedAt: '2026-12-02T09:00:00.000Z', node: 'v22', memoryMb: 120 },
        api: { requests: 10, clientErrors: 1, serverErrors: 0, medianMs: 12, p95Ms: null, hours: [{ startsAt: '2026-12-02T09:00:00.000Z', requests: 10, serverErrors: 0 }], slowest: [] },
      });
    renderWithProviders(<HealthPage />);
    const card = (id: string) => document.querySelector<HTMLElement>(`[data-service="${id}"]`)!;
    await screen.findByText('Database');
    expect(within(card('database')).getByText('Working')).toBeInTheDocument();
    expect(card('database')).toHaveTextContent('3 ms');
    expect(within(card('google')).getByText('Off')).toBeInTheDocument();
    expect(within(card('storage')).getByText('Down')).toBeInTheDocument();
    expect(screen.getByText('No requests yet')).toBeInTheDocument();
  });
});

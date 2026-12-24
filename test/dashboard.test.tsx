// The dashboard, Live Operations, Sales & Analytics, System Health and User activity.

import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonErr, jsonOk, pickOption, renderWithProviders } from './utils';
import AnalyticsPage from '@/app/(app)/analytics/page';
import EventsPage from '@/app/(app)/events/page';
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
  kpis: { businesses: kpi(12), users: kpi(34), staff: kpi(5), bills: windowed(900), sales: windowed(12345600) },
  now: { businessesOnline: 2, businessesSelling: 6, billsToday: 41, netTodayMinor: 1834500, phonesToday: 3, sessions: 4 },
  attention: { suspendedBusinesses: 0, blockedUsers: 0, stoppedBusinesses: 0, silentBusinesses: 2, mismatchedBusinesses: 0 },
};
const points = [
  { from: 20261201, to: 20261201, value: 3 },
  { from: 20261202, to: 20261202, value: 5 },
];
const share = (name: string, value: number) => ({ key: name, name, value });
const top = (over: object) => ({ id: 's1', name: 'Spice Route', owner: 'Asha Rao', bills: 10, netMinor: 900000, ...over });
const BREAKDOWN = {
  businessesByStatus: [share('Active', 9), share('Trial', 3)],
  businessesByCategory: [],
  businessesByState: [],
  usersBySignIn: [share('Mobile', 30)],
  topBusinesses: [top({}), top({ id: 's2', name: 'Chai Point', bills: 2, netMinor: 5000000 })],
};

let calls: Array<{ path: string; query: Record<string, string> }>;
let answers: Record<string, () => Response>;

beforeEach(() => {
  calls = [];
  answers = {
    '/v1/platform/overview': () => jsonOk(STATS),
    '/v1/platform/overview/series': () => jsonOk({ metric: 'businesses', granularity: 'daily', points }),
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
    expect(await screen.findByText('All businesses')).toBeInTheDocument();
    // One figure for every business, charted first; no separate stores, installs or keys figures.
    expect(screen.getAllByRole('button', { name: /All businesses|All users|Bills|Net sales|Staff/ }).map((b) => b.textContent)).toHaveLength(5);
    expect(screen.queryByText(/stores?\b|Online businesses|Active keys/i)).toBeNull();
    await waitFor(() => expect(asked('/v1/platform/overview/series')[0]!.query.metric).toBe('businesses'));
    expect(screen.getByText('2 / 6')).toBeInTheDocument();
    expect(screen.getByText('Silent businesses')).toBeInTheDocument();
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

  it('the top businesses are re-ranked by net sales', async () => {
    const user = userEvent.setup();
    renderWithProviders(<OverviewPage />);
    const order = () => screen.getAllByText(/^(Spice Route|Chai Point)$/).map((e) => e.textContent);
    await screen.findByText('Chai Point');
    expect(order()).toEqual(['Spice Route', 'Chai Point']);
    await pickOption(user, screen.getByRole('combobox', { name: 'Rank businesses' }), 'By net sales');
    expect(order()).toEqual(['Chai Point', 'Spice Route']);
  });

  it('a failure offers a retry', async () => {
    answers['/v1/platform/overview'] = () => jsonErr('INTERNAL', 'Something broke', 500);
    renderWithProviders(<OverviewPage />);
    expect(await screen.findByRole('button', { name: /try again|retry/i })).toBeInTheDocument();
  });
});

describe('Live Operations', () => {
  it('says which businesses are online, app or web, and filters on the server', async () => {
    answers['/v1/platform/live-businesses'] = () =>
      jsonOk({
        items: [
          { id: 's1', kind: 'APP', name: 'Spice Route', owner: 'Asha Rao', state: 'ONLINE', businessDate: 20261202, billsToday: 41, netTodayMinor: 1834500, phones: 2, lastSaleAt: new Date().toISOString() },
          { id: 's2', kind: 'APP', name: 'Chai Point', owner: null, state: 'SILENT', businessDate: 20261202, billsToday: 0, netTodayMinor: 0, phones: 1, lastSaleAt: null },
          { id: 'b9', kind: 'WEB', name: 'Blue Oven', owner: null, state: 'QUIET', businessDate: 20261202, billsToday: 3, netTodayMinor: 9000, phones: null, lastSaleAt: new Date().toISOString() },
        ],
        total: 3,
        page: 1,
        limit: 50,
        now: { online: 1, businesses: 3, billsToday: 41, netTodayMinor: 1834500 },
      });
    const user = userEvent.setup();
    renderWithProviders(<LivePage />);
    const row = (await screen.findByText('Spice Route')).closest('tr')!;
    expect(within(row).getByText('Online')).toBeInTheDocument();
    expect(within(screen.getByText('Chai Point').closest('tr')!).getByText('Never')).toBeInTheDocument();
    // An app business opens on its sales; a web one has no such tab.
    expect(screen.getByRole('link', { name: 'Spice Route' })).toHaveAttribute('href', '/businesses/s1?tab=sales');
    expect(screen.getByRole('link', { name: 'Blue Oven' })).toHaveAttribute('href', '/businesses/b9');
    await user.type(screen.getByRole('textbox', { name: 'Search businesses' }), 'chai');
    await waitFor(() => expect(asked('/v1/platform/live-businesses').at(-1)!.query.q).toBe('chai'));
  });
});

describe('Sales & Analytics', () => {
  it('shows the 30-day figures and a chart each, never two scales on one', async () => {
    answers['/v1/platform/analytics'] = () =>
      jsonOk({
        last30: { netMinor: 12345600, bills: 900, averageBillMinor: 13717, businessesSelling: 4, businesses: 6 },
        sales: points,
        bills: points,
        growth: [{ from: 20261201, to: 20261231, businesses: 2, users: 9 }],
        salesByCategory: [share('Food & Beverage', 12345600)],
        topBusinesses: BREAKDOWN.topBusinesses,
      });
    renderWithProviders(<AnalyticsPage />);
    expect(await screen.findByText('4 / 6')).toBeInTheDocument();
    for (const name of ['Net sales', 'Bills', 'New businesses', 'New users']) expect(screen.getByRole('heading', { name })).toBeInTheDocument();
  });
});

describe('System Health', () => {
  it('says what is down, what is off, how long the database took, and counts only what is recorded', async () => {
    answers['/v1/platform/health'] = () =>
      jsonOk({
        checkedAt: '2026-12-02T10:00:00.000Z',
        services: [
          { id: 'database', name: 'Database', state: 'OK', detail: 'PostgreSQL', latencyMs: 3 },
          { id: 'google', name: 'Google sign-in', state: 'OFF', detail: 'Not set up', latencyMs: null },
          { id: 'storage', name: 'Photos', state: 'DOWN', detail: 'Cannot write', latencyMs: null },
        ],
        server: { environment: 'development', startedAt: '2026-12-02T09:00:00.000Z', node: 'v22', memoryMb: 120 },
        api: { requests: 1310, clientErrors: 12, serverErrors: 2, slow: 7, hours: [{ startsAt: '2026-12-02T09:00:00.000Z', requests: 10, serverErrors: 0 }], slowest: [] },
      });
    renderWithProviders(<HealthPage />);
    const card = (id: string) => document.querySelector<HTMLElement>(`[data-service="${id}"]`)!;
    await screen.findByText('Database');
    expect(within(card('database')).getByText('Working')).toBeInTheDocument();
    expect(card('database')).toHaveTextContent('3 ms');
    expect(within(card('google')).getByText('Off')).toBeInTheDocument();
    expect(within(card('storage')).getByText('Down')).toBeInTheDocument();
    const tile = (label: string) => document.querySelector<HTMLElement>(`[data-metric="${label}"]`)!;
    expect(tile('Server errors')).toHaveTextContent('2');
    expect(tile('Refused requests')).toHaveTextContent('12');
    expect(tile('Slow requests')).toHaveTextContent('7');
    expect(tile('Slow requests')).toHaveTextContent('A second or more');
    expect(tile('Recorded in all')).toHaveTextContent('1,310');
    expect(document.querySelectorAll('[data-metric]')).toHaveLength(4);
    // A phone that is doing fine is not in the log: nothing here may read as every request.
    expect(screen.getByRole('heading', { name: 'Recorded requests' }).closest('[data-section]')).toHaveTextContent('failed or slow ones, and all of this console’s own');
    expect(screen.queryByText('Requests, 24 hours')).toBeNull();
    expect(screen.getByText('Nothing recorded')).toBeInTheDocument();
  });
});

describe('User activity', () => {
  const steps = (started: number, paid: number) => () =>
    jsonOk({ from: '', to: '', events: [], funnel: [{ step: 'checkout', label: 'Started paying', people: started }, { step: 'paid', label: 'Paid', people: paid }] });
  beforeEach(() => {
    answers['/v1/platform/events'] = () => jsonOk({ items: [], total: 0, page: 1, limit: 50 });
    answers['/v1/platform/events/names'] = () => jsonOk([]);
  });

  it('shows the way to a payment in the two steps the server has, and promises no taps', async () => {
    answers['/v1/platform/events/summary'] = steps(20, 15);
    renderWithProviders(<EventsPage />);
    const path = (await screen.findByRole('heading', { name: 'Path to a payment, last 30 days' })).closest('[data-section]') as HTMLElement;
    expect(within(path).getAllByRole('listitem').map((s) => s.textContent)).toEqual(['Started paying20', 'Paid1575% of the step before']);
    expect(await screen.findByText('No events yet')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/plans opened|open plans|App steps/i);
  });

  it('gives no share when more paid than started here: an app store tells us of no start', async () => {
    answers['/v1/platform/events/summary'] = steps(2, 5);
    renderWithProviders(<EventsPage />);
    const path = (await screen.findByRole('heading', { name: 'Path to a payment, last 30 days' })).closest('[data-section]') as HTMLElement;
    expect(path).not.toHaveTextContent('%');
    expect(path).toHaveTextContent('A purchase in the App Store or Google Play shows under Paid only.');
  });
});

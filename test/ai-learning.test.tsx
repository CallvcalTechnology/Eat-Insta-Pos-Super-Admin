// AI assistant → Product learning (2026-12-28): the job's switch, hours and Run now, its runs with their
// errors, and the product learning table.

import * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { pickOption, renderWithProviders } from './utils';
import AiLearningPage from '@/app/(app)/ai-learning/page';
import { aiWord, learningError } from '@/lib/ai';
import type { AiLearning, AiLearningProduct, AiLearningRun } from '@/lib/api/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/ai-learning',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const ok = (data: unknown, status = 200) => json({ success: true, data }, status);

const run = (over: Partial<AiLearningRun> = {}): AiLearningRun => ({
  id: 'r1', trigger: 'SCHEDULE', outcome: 'OK', startedByName: null, startedAt: '2026-12-28T10:00:00.000Z', finishedAt: '2026-12-28T10:01:00.000Z',
  found: 40, learned: 36, notClothes: 4, failed: 0, error: null, calls: 2, costMicroUsd: 50_000, ...over,
});

const base = (over: Partial<AiLearning> = {}): AiLearning => ({
  scheduleOn: true, everyHours: 1, maxProductsPerRun: 500, ai: 'READY', lastCheckAt: '2026-12-28T10:00:00.000Z', nextCheckAt: '2026-12-28T11:00:00.000Z', running: false,
  usdInrPaise: 8600, products: { WAITING: 3, LEARNED: 36, NOT_CLOTHES: 4, FAILED: 1 }, runs: [run()],
  shops: [{ businessId: 'b1', name: 'Style Point', products: 44, learned: 36, waiting: 3, failed: 1, lastLearnedAt: '2026-12-28T10:01:00.000Z' }],
  ...over,
});

const product = (over: Partial<AiLearningProduct> = {}): AiLearningProduct => ({
  id: 'p1', businessId: 'b1', businessName: 'Style Point', name: 'Linen shirt', category: 'Shirts', options: ['M', 'L', 'Navy'], status: 'LEARNED', slot: 'TOP',
  wearers: ['MEN'], colours: ['NAVY', 'DARK_GREEN'], occasions: ['OFFICE'], error: null, changedAt: '2026-12-28T09:00:00.000Z', learnedAt: '2026-12-28T10:01:00.000Z', ...over,
});

interface Call {
  method: string;
  path: string;
  query: Record<string, string>;
  body: Record<string, unknown> | undefined;
}
let calls: Call[];
let state: AiLearning;
let products: AiLearningProduct[];
let refuseRun: { status: number; message: string } | null;
const sent = (method: string, path: string) => calls.filter((c) => c.method === method && c.path === `/v1/platform/ai/learning${path}`);

beforeEach(() => {
  window.sessionStorage.clear();
  window.sessionStorage.setItem('eia.accessToken', 'access-1');
  calls = [];
  state = base();
  products = [product()];
  refuseRun = null;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const u = new URL(url);
      const call = { method: init.method ?? 'GET', path: u.pathname, query: Object.fromEntries(u.searchParams), body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined };
      calls.push(call);
      const path = call.path.replace('/v1/platform/ai/learning', '');
      if (path === '' && call.method === 'GET') return ok(state);
      if (path === '' && call.method === 'PATCH') {
        state = { ...state, ...call.body };
        if (!state.scheduleOn) state.nextCheckAt = null;
        return ok(state);
      }
      if (path === '/run') {
        if (refuseRun) return json({ success: false, code: 'CONFLICT', message: refuseRun.message }, refuseRun.status);
        state = { ...state, running: true, runs: [run({ id: 'r2', trigger: 'MANUAL', outcome: 'RUNNING', startedByName: 'Asha', finishedAt: null }), ...state.runs] };
        return ok(state, 202);
      }
      if (path === '/products') return ok({ items: products, total: products.length, page: Number(call.query.page), limit: Number(call.query.limit) });
      if (path === '/again') return ok({ count: Array.isArray(call.body?.ids) ? call.body.ids.length : 44 });
      return json({ success: false, code: 'NOT_FOUND', message: `No ${call.path}` }, 404);
    }),
  );
});

describe('Product learning', () => {
  it('is switched off, and Run now still works then', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AiLearningPage />);
    const toggle = await screen.findByRole('switch', { name: 'Learn products on a schedule' });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    await waitFor(() => expect(toggle).not.toBeChecked());
    expect(sent('PATCH', '').map((c) => c.body)).toEqual([{ scheduleOn: false }]);
    expect(screen.getByText(/no product is read by itself/)).toBeInTheDocument();
    expect(screen.getByText('Next: not scheduled')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Run now' }));
    expect(await screen.findByRole('button', { name: 'Running…' })).toBeDisabled();
    expect(sent('POST', '/run')).toHaveLength(1);
    expect(screen.getByText('Asha')).toBeInTheDocument();
  });

  it('sets the hours and the most products of a run', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AiLearningPage />);
    await screen.findByText('Learn products on a schedule');
    await pickOption(user, screen.getByRole('combobox', { name: 'How often' }), 'Once a day');
    await waitFor(() => expect(sent('PATCH', '')).toHaveLength(1));
    const max = screen.getByLabelText('Most products per run');
    await user.clear(max);
    await user.type(max, '10');
    expect(screen.getByText('20 to 5,000')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await user.clear(max);
    await user.type(max, '200');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sent('PATCH', '').map((c) => c.body)).toEqual([{ everyHours: 24 }, { maxProductsPerRun: 200 }]));
  });

  it.each([
    ['OFF', /AI assistant is turned off/],
    ['NOT_CONFIGURED', /No AI provider is ready/],
  ] as const)('with the AI %s it says why nothing can run', async (ai, words) => {
    state = base({ ai, nextCheckAt: null });
    renderWithProviders(<AiLearningPage />);
    expect(await screen.findByText(words)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Run now' })).toBeDisabled();
  });

  it('shows the server’s words when a run is refused', async () => {
    refuseRun = { status: 409, message: 'A run is already going' };
    const user = userEvent.setup();
    renderWithProviders(<AiLearningPage />);
    await user.click(await screen.findByRole('button', { name: 'Run now' }));
    expect(await screen.findByText('A run is already going')).toBeInTheDocument();
  });

  it('lists the runs with what they read, cost and why they ended', async () => {
    state = base({ runs: [run(), run({ id: 'r0', outcome: 'FAILED', learned: 0, notClothes: 0, error: 'HTTP 401', calls: 1, costMicroUsd: 0 })] });
    renderWithProviders(<AiLearningPage />);
    const failed = (await screen.findByText('Failed')).closest('tr')!;
    expect(within(failed).getByText('The provider refused the saved API key')).toBeInTheDocument();
    const done = screen.getByText('Done').closest('tr')!;
    expect(within(done).getByText('36')).toBeInTheDocument();
    // $0.05 at ₹86.
    expect(within(done).getByText('₹4.30')).toBeInTheDocument();
  });

  it('shows the table, filters it, and reads one product again', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AiLearningPage />);
    const row = (await screen.findByText('Linen shirt')).closest('tr')!;
    expect(within(row).getByText('Top')).toBeInTheDocument();
    expect(within(row).getByText('Navy, Dark green')).toBeInTheDocument();
    expect(sent('GET', '/products')[0]!.query).toEqual({ page: '1', limit: '25' });

    await user.click(within(row).getByRole('button', { name: 'Read Linen shirt again' }));
    await waitFor(() => expect(sent('POST', '/again').map((c) => c.body)).toEqual([{ businessId: 'b1', ids: ['p1'] }]));

    products = [];
    await pickOption(user, screen.getByRole('combobox', { name: 'Status' }), 'Not read');
    expect(await screen.findByText('No product matches')).toBeInTheDocument();
    await pickOption(user, screen.getByRole('combobox', { name: 'Shop' }), 'Style Point');
    await user.type(screen.getByLabelText('Search products'), 'jeans');
    await waitFor(() => expect(sent('GET', '/products').at(-1)!.query).toEqual({ businessId: 'b1', status: 'FAILED', q: 'jeans', page: '1', limit: '25' }));
  });

  it('asks before it reads a whole shop again', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AiLearningPage />);
    await user.click(await screen.findByRole('button', { name: 'Read all products of Style Point again' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/pays the AI provider/)).toBeInTheDocument();
    expect(sent('POST', '/again')).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Read again' }));
    await waitFor(() => expect(sent('POST', '/again').map((c) => c.body)).toEqual([{ businessId: 'b1' }]));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('is plain with nothing sent yet, and with a server that has no such page', async () => {
    state = base({ products: { WAITING: 0, LEARNED: 0, NOT_CLOTHES: 0, FAILED: 0 }, runs: [], shops: [], lastCheckAt: null });
    products = [];
    const { unmount } = renderWithProviders(<AiLearningPage />);
    expect(await screen.findByText('No products yet')).toBeInTheDocument();
    expect(screen.getByText(/No run yet/)).toBeInTheDocument();
    unmount();
    vi.stubGlobal('fetch', vi.fn(async () => json({ success: false, code: 'NOT_FOUND', message: 'Not found' }, 404)));
    renderWithProviders(<AiLearningPage />);
    expect(await screen.findByText('Not found')).toBeInTheDocument();
  });
});

describe('the words of product learning', () => {
  it('words codes, and never shows a bare one alone', () => {
    expect(learningError('SCHEDULE_OFF')).toBe('The schedule was turned off during the run');
    expect(learningError('HTTP 529')).toBe('The provider could not answer (HTTP 529)');
    expect(aiWord('DARK_GREEN')).toBe('Dark green');
  });
});

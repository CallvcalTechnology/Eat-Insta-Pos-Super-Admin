// The AI assistant pages (2026-12-18): the provider card (key, model dropdown, Test), the limits,
// the usage page, and a plan's AI limits.

import * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { pickOption, renderWithProviders } from './utils';
import AiSettingsPage from '@/app/(app)/ai-settings/page';
import AiUsagePage from '@/app/(app)/ai-usage/page';
import { AccountWallet } from '@/components/ai/account-wallet';
import { istRange, paiseOf, topUpPrice } from '@/lib/ai';
import { paiseFromRupees } from '@/components/ai/packs-panel';
import type { AiPack, AiPriceTable, AiSettings, AiUsageReport } from '@/lib/api/types';
import { usdPerMTok } from '@/components/ai/prices-panel';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/ai-settings',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

const ok = (data: unknown, status = 200) => new Response(JSON.stringify({ success: true, data }), { status, headers: { 'content-type': 'application/json' } });

interface Call {
  method: string;
  path: string;
  body: Record<string, unknown> | undefined;
}
let calls: Call[];
let settings: AiSettings;
let packs: AiPack[];

const card = (over: Partial<AiSettings['providers'][number]> = {}): AiSettings['providers'][number] => ({
  kind: 'ANTHROPIC',
  name: 'Anthropic (Claude)',
  active: false,
  keySaved: false,
  keyEnding: null,
  keyUnreadable: false,
  model: null,
  suggestedModel: 'claude-opus-5-5',
  price: null,
  priceInputPerMTok: null,
  priceOutputPerMTok: null,
  lastTest: null,
  updatedAt: null,
  ...over,
});

const base = (over: Partial<AiSettings> = {}): AiSettings => ({
  enabled: false,
  deviceAiShown: true,
  defaultDailyQuestions: 5,
  defaultMonthlyQuestions: 50,
  maxStepsPerQuestion: 8,
  effort: 'medium',
  maxOutputTokens: 8000,
  usdInrPaise: 8600,
  usdInrAuto: true,
  usdInrCheckedAt: null,
  walletPlatformFeeBps: 500,
  walletGstBps: 1800,
  walletRazorpayFeeBps: 236,
  walletAppleFeeBps: 3000,
  walletGoogleFeeBps: 3000,
  walletMinBalanceMinor: 500,
  ready: false,
  providers: [card()],
  updatedAt: '2026-12-18T10:00:00.000Z',
  ...over,
});

const MODELS = [
  { id: 'claude-opus-5-5', displayName: 'Claude Opus 5.5', createdAt: null, price: { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 } },
  { id: 'claude-haiku-5-5', displayName: 'Claude Haiku 5.5', createdAt: null, price: { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 } },
];

const usage: AiUsageReport = {
  from: '2026-11-19',
  to: '2026-12-18',
  usdInrPaise: 8600,
  totals: { questions: 12, accounts: 3, calls: 30, failedCalls: 1, refusedCalls: 0, inputTokens: 40_000, outputTokens: 6_000, cacheReadTokens: 90_000, cacheWriteTokens: 5_000, costMicroUsd: 1_000_000, unpricedCalls: 0 },
  byDay: [{ date: '2026-12-18', questions: 12, calls: 30, costMicroUsd: 1_000_000 }],
  byModel: [{ model: 'claude-opus-5-5', calls: 29, inputTokens: 40_000, outputTokens: 6_000, costMicroUsd: 1_000_000 }],
  topAccounts: [{ userId: 'u1', name: 'Sharma Dhaba', email: 'owner@example.test', questions: 9, costMicroUsd: 800_000, lastAskedAt: '2026-12-18T09:00:00.000Z' }],
  recentFailures: [{ at: '2026-12-18T08:00:00.000Z', model: 'claude-opus-5-5', outcome: 'ERROR', error: 'RATE_LIMITED', email: 'owner@example.test' }],
};

let prices: AiPriceTable;
const priceTable = (): AiPriceTable => ({
  provider: 'ANTHROPIC',
  sourceUrl: 'https://platform.claude.com/docs/en/about-claude/pricing.md',
  refreshEveryHours: 24,
  lastRun: { at: '2026-12-19T06:00:00.000Z', outcome: 'OK', found: 22, changed: 0, added: 9, message: null },
  lastOkAt: '2026-12-19T06:00:00.000Z',
  items: [
    { model: 'claude-fable-5-1', displayName: 'Claude Fable 5.1', input: 10, output: 50, cacheRead: 0.25, cacheWrite: 12.5, source: 'OFFICIAL', checkedAt: '2026-12-19T06:00:00.000Z', changedAt: '2026-12-19T06:00:00.000Z', inUse: false },
    { model: 'claude-opus-5-5', displayName: 'Claude Opus 5.5', input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5, source: 'SEED', checkedAt: null, changedAt: '2026-12-19T06:00:00.000Z', inUse: true },
  ],
});

beforeEach(() => {
  prices = priceTable();
  window.sessionStorage.clear();
  window.sessionStorage.setItem('eia.accessToken', 'access-1');
  calls = [];
  settings = base();
  packs = [
    { id: 'p1', name: '50 questions', questions: 50, priceMinor: 9_900, currency: 'INR', active: true, sortOrder: 0, updatedAt: '2026-12-18T10:00:00.000Z', sold: 3, revenueMinor: 29_700, appleProductId: 'com.eatinsta.pos.ai50', googleProductId: null },
  ];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const u = new URL(url);
      const call = { method: init.method ?? 'GET', path: u.pathname, body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined };
      calls.push(call);
      if (call.path === '/v1/platform/ai/settings' && call.method === 'GET') return ok(settings);
      if (call.path === '/v1/platform/ai/settings' && call.method === 'PATCH') {
        settings = { ...settings, ...call.body, updatedAt: new Date().toISOString() };
        return ok(settings);
      }
      if (call.path === '/v1/platform/ai/providers/anthropic/models') return ok(MODELS);
      if (call.path === '/v1/platform/ai/providers/anthropic' && call.method === 'PATCH') {
        settings = base({
          ...settings,
          providers: [card({ keySaved: true, keyEnding: 'WXYZ', model: String(call.body?.model ?? 'claude-opus-5-5'), price: MODELS[0]!.price, updatedAt: new Date().toISOString() })],
        });
        return ok(settings);
      }
      if (call.path === '/v1/platform/ai/providers/anthropic/test') {
        settings = base({ ...settings, providers: [card({ ...settings.providers[0], lastTest: { at: '2026-12-18T10:05:00.000Z', ok: true, error: null, latencyMs: 812 } })] });
        return ok(settings);
      }
      if (call.path.startsWith('/v1/platform/ai/wallets/u1'))
        return ok({ balanceMinor: 9_855, entries: [{ id: 'e1', kind: 'USAGE', amountMinor: -145, at: '2026-12-28T10:00:00.000Z', costMicroUsd: 16_000, platformFeeBps: 500, note: null, createdBy: null }] });
      if (call.path === '/v1/platform/ai/usage') return ok(usage);
      if (call.path === '/v1/platform/ai/providers/anthropic/prices' && call.method === 'GET') return ok(prices);
      if (/\/providers\/(openai|gemini)\/prices$/.test(call.path) && call.method === 'GET') {
        // Kept by hand: no official page is read, so no refresh and no last run.
        const provider = call.path.includes('openai') ? 'OPENAI' : 'GEMINI';
        return ok({ provider, sourceUrl: 'https://developers.openai.com/api/docs/pricing', refreshEveryHours: 0, lastRun: null, lastOkAt: null, items: [] });
      }
      if (call.path === '/v1/platform/ai/providers/anthropic/prices/refresh') {
        prices = { ...prices, lastRun: { at: new Date().toISOString(), outcome: 'FAILED', found: 0, changed: 0, added: 0, message: 'The pricing page answered 503' } };
        return ok(prices);
      }
      if (call.path === '/v1/platform/ai/providers/anthropic/prices/claude-opus-5-5' && call.method === 'PUT') {
        prices = { ...prices, items: prices.items.map((i) => (i.model === 'claude-opus-5-5' ? { ...i, ...(call.body as object), source: 'ADMIN' as const } : i)) };
        return ok(prices);
      }
      if (call.path === '/v1/platform/ai/packs' && call.method === 'GET') return ok({ items: packs });
      if (call.path === '/v1/platform/ai/packs' && call.method === 'POST') {
        const made = { id: 'p2', currency: 'INR', active: true, sortOrder: 0, updatedAt: '2026-12-18T11:00:00.000Z', sold: 0, revenueMinor: 0, ...call.body } as AiPack;
        packs = [...packs, made];
        return ok(made, 201);
      }
      if (call.path === '/v1/platform/ai/packs/p1' && call.method === 'PATCH') {
        packs = packs.map((p) => (p.id === 'p1' ? { ...p, ...call.body } : p));
        return ok(packs[0]);
      }
      return new Response('{}', { status: 404 });
    }),
  );
});

describe('AI providers & limits', () => {
  it('hides and shows the offline AI in the apps on its own switch', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AiSettingsPage />);
    const toggle = await screen.findByRole('switch', { name: 'Show offline AI in the apps' });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Show offline AI in the apps' })).not.toBeChecked());
    expect(calls.find((c) => c.method === 'PATCH')).toMatchObject({ path: '/v1/platform/ai/settings', body: { deviceAiShown: false } });
    expect(screen.getByText(/Callvcal AI takes its place/)).toBeInTheDocument();
    // Our AI in the cloud is another switch.
    expect(screen.getByRole('switch', { name: 'Offer the AI assistant in the app' })).not.toBeChecked();
  });

  it('shows a card for each provider; only Anthropic’s prices are read from its page', async () => {
    settings = base({
      providers: [
        card({ active: true, keySaved: true, keyEnding: 'WXYZ', model: 'claude-opus-5-5' }),
        card({ kind: 'OPENAI', name: 'OpenAI', suggestedModel: 'gpt-6.1-terra' }),
        card({ kind: 'GEMINI', name: 'Google Gemini', suggestedModel: 'gemini-3.5-flash' }),
      ],
    });
    renderWithProviders(<AiSettingsPage />);
    expect(await screen.findByText('OpenAI')).toBeInTheDocument();
    expect(screen.getByText('Google Gemini')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('sk-…')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('AIza…')).toBeInTheDocument();
    expect(screen.queryByText('More providers')).not.toBeInTheDocument();
    // OpenAI's prices are kept by hand: its panel has no check against a page.
    expect(await screen.findByText(/this provider’s prices are not read from its pricing page/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Check now' })).toHaveLength(1);
  });

  it('loads models with a pasted key, saves the key and the chosen model, and tests the provider', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AiSettingsPage />);
    expect(await screen.findByText('Anthropic (Claude)')).toBeInTheDocument();
    expect(screen.getByText('Not set up')).toBeInTheDocument();

    await user.type(screen.getByLabelText('API key'), 'sk-ant-api03-test-key-0123456789WXYZ');
    await user.click(screen.getByRole('button', { name: /Load models/ }));
    await waitFor(() => expect(calls.some((c) => c.path.endsWith('/models') && c.body?.apiKey === 'sk-ant-api03-test-key-0123456789WXYZ')).toBe(true));
    await pickOption(user, screen.getByLabelText('Model'), /Claude Haiku 5.5/);

    await user.click(screen.getByRole('button', { name: /^Save$/ }));
    await waitFor(() => expect(calls.find((c) => c.method === 'PATCH' && c.path.endsWith('/providers/anthropic'))?.body).toEqual({ apiKey: 'sk-ant-api03-test-key-0123456789WXYZ', model: 'claude-haiku-5-5' }));

    await user.click(await screen.findByRole('button', { name: /Test/ }));
    expect(await screen.findByText(/Worked · 812 ms/)).toBeInTheDocument();
  });

  it('saves only the limits that changed', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AiSettingsPage />);
    const daily = await screen.findByLabelText('Questions per day');
    await user.clear(daily);
    await user.type(daily, '10');
    await user.click(screen.getByRole('button', { name: /Save limits/ }));
    await waitFor(() => expect(calls.find((c) => c.method === 'PATCH' && c.path === '/v1/platform/ai/settings')?.body).toEqual({ defaultDailyQuestions: 10 }));
  });
});

describe('AI question packs', () => {
  it('lists packs with sales, adds one in rupees, and takes one off sale', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AiSettingsPage />);
    expect(await screen.findByText('50 questions')).toBeInTheDocument();
    expect(screen.getByText('₹297.00')).toBeInTheDocument();
    expect(screen.getByText('App Store')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Add pack/ }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.type(dialog.getByLabelText(/^Name/), '200 questions');
    await user.type(dialog.getByLabelText(/^Questions/), '200');
    await user.type(dialog.getByLabelText(/^Price/), '299.50');
    await user.type(dialog.getByLabelText(/^Google Play product id/), 'ai_questions_200');
    await user.click(dialog.getByRole('button', { name: /^Add pack$/ }));
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'POST' && c.path === '/v1/platform/ai/packs')?.body).toEqual({ name: '200 questions', questions: 200, priceMinor: 29_950, sortOrder: 0, appleProductId: null, googleProductId: 'ai_questions_200' }),
    );

    await user.click(screen.getByRole('switch', { name: '50 questions on sale' }));
    await waitFor(() => expect(calls.find((c) => c.method === 'PATCH' && c.path === '/v1/platform/ai/packs/p1')?.body).toEqual({ active: false }));
  });

  it('reads a typed price as paise', () => {
    expect(paiseFromRupees('₹1,299.5')).toBe(129_950);
    expect(paiseFromRupees('99')).toBe(9_900);
    expect(paiseFromRupees('9.999')).toBeNaN();
  });
});

describe('AI wallet', () => {
  it('works out a price that leaves exactly the credit after GST and the payment fee', () => {
    // The same figures as pos-backend's wallet-price.test.ts.
    expect(topUpPrice(10_000, 1800, 236)).toEqual({ creditMinor: 10_000, paymentFeeMinor: 287, gstMinor: 1_852, priceMinor: 12_139 });
  });

  it('shows what a top-up is made of, adds one by its credit, and saves a changed fee', async () => {
    const user = userEvent.setup();
    packs = [...packs, { id: 't1', name: 'Starter', questions: 0, creditMinor: 10_000, priceMinor: 12_139, currency: 'INR', active: true, sortOrder: 0, updatedAt: '2026-12-28T10:00:00.000Z', sold: 0, revenueMinor: 0, appleProductId: null, googleProductId: null }];
    renderWithProviders(<AiSettingsPage />);
    const row = within((await screen.findByText('Starter')).closest('tr')!);
    for (const text of ['₹100.00', '₹18.52', '₹2.87', '₹121.39']) expect(row.getByText(text)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Add top-up/ }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.type(dialog.getByLabelText(/^Name/), 'Big');
    await user.type(dialog.getByLabelText(/^Credit/), '500');
    expect(dialog.getByText(/₹606\.91/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: /^Add top-up$/ }));
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'POST' && c.path === '/v1/platform/ai/packs')?.body).toEqual({ name: 'Big', creditMinor: 50_000, sortOrder: 0, appleProductId: null, googleProductId: null }),
    );

    const fee = screen.getByLabelText('Platform fee (%)');
    await user.clear(fee);
    await user.type(fee, '7.5');
    await user.click(screen.getByRole('button', { name: /Save fees/ }));
    await waitFor(() => expect(calls.find((c) => c.method === 'PATCH' && c.path === '/v1/platform/ai/settings')?.body).toEqual({ walletPlatformFeeBps: 750 }));
  });

  it('adjusts one account by hand, with a note', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AccountWallet userId="u1" />);
    expect(await screen.findByText('₹98.55')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Adjust/ }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.type(dialog.getByLabelText(/^Amount/), '-20');
    await user.type(dialog.getByLabelText(/^Note/), 'Refunded by bank');
    await user.click(dialog.getByRole('button', { name: /^Take ₹20.00$/ }));
    await waitFor(() => expect(calls.find((c) => c.method === 'POST' && c.path.endsWith('/adjustments'))?.body).toEqual({ amountMinor: -2_000, note: 'Refunded by bank' }));
  });
});

describe('AI model prices', () => {
  it('shows each model’s price, its source and the last check, and sets one by hand', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AiSettingsPage />);
    expect(await screen.findByText('Claude Fable 5.1')).toBeInTheDocument();
    expect(screen.getByText('$0.25')).toBeInTheDocument();
    expect(screen.getByText('In use')).toBeInTheDocument();
    expect(screen.getByText(/22 models read, 0 changed, 9 added/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Set the price of Claude Opus 5.5' }));
    const dialog = within(await screen.findByRole('dialog'));
    const input = dialog.getByLabelText(/^Input/);
    await user.clear(input);
    await user.type(input, '3.5');
    await user.click(dialog.getByRole('button', { name: /Save price/ }));
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ input: 3.5, output: 20, cacheRead: 0.2, cacheWrite: 5 }),
    );
    expect(await screen.findByText('Set here')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Use the official price for Claude Opus 5.5' })).toBeInTheDocument();
  });

  it('says when the last check failed and that the prices are the last good ones', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AiSettingsPage />);
    await user.click(await screen.findByRole('button', { name: /Check now/ }));
    expect(await screen.findByText(/Last check failed .*The pricing page answered 503.*last good ones/)).toBeInTheDocument();
  });

  it('writes dollars the way the price page does', () => {
    expect(usdPerMTok(4)).toBe('$4');
    expect(usdPerMTok(0.2)).toBe('$0.20');
    expect(usdPerMTok(12.5)).toBe('$12.50');
    expect(usdPerMTok(0.125)).toBe('$0.125');
    expect(usdPerMTok(0.01)).toBe('$0.01');
  });
});

describe('AI usage', () => {
  it('shows questions, cost in rupees, top accounts and failures', async () => {
    renderWithProviders(<AiUsagePage />);
    expect(await screen.findByText('Sharma Dhaba')).toBeInTheDocument();
    expect(screen.getByText('RATE_LIMITED')).toBeInTheDocument();
    // $1.00 at ₹86 a dollar.
    expect(screen.getAllByText(/\$1\.00/).length).toBeGreaterThan(0);
    const q = calls.find((c) => c.path === '/v1/platform/ai/usage');
    expect(q).toBeTruthy();
  });

  it('says what outfit matching cost, and nothing with an older server', async () => {
    const { unmount } = renderWithProviders(<AiUsagePage />);
    expect(await screen.findByText('Sharma Dhaba')).toBeInTheDocument();
    expect(screen.queryByText(/Outfit matching/)).not.toBeInTheDocument();
    unmount();
    usage.outfits = { photos: 7, photoCostMicroUsd: 100_000, learningCalls: 2, learningCostMicroUsd: 50_000 };
    renderWithProviders(<AiUsagePage />);
    expect(await screen.findByText(/7 customer photos for ₹8\.60, and 2 product learning calls for ₹4\.30/)).toBeInTheDocument();
    delete usage.outfits;
  });

  it('counts India days and converts cost to paise', () => {
    // 20:00 UTC on 17 Dec is 01:30 on 18 Dec in India.
    expect(istRange(7, Date.parse('2026-12-17T20:00:00Z'))).toEqual({ from: '2026-12-12', to: '2026-12-18' });
    expect(paiseOf(1_000_000, 8600)).toBe(8600);
  });
});

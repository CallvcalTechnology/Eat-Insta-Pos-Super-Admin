// A store's Sales (EATINSTA_M2A_INSIGHTS_PLAN W2, M2a-R36): the seven sections
// as tabs with the period on the right, each drawn by Insights' own component
// from the platform route's answer, and the section and period kept in the URL.
//
// The store page is mounted whole with fetch mocked; the analytics answers are
// the shared sales cases (pos-backend contract/sales-cases.json), as Insights'
// own section tests use them.

import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from './utils';
import { CASES_RESTAURANT, caseAnswer } from './cases';
import { SalesTab } from '@/components/business/record/sales-tab';
import { appDetail } from './business-fixtures';
import { AdjustmentsSection } from '@/components/analytics/sections/adjustments';
import { ItemsSection } from '@/components/analytics/sections/items';
import { OrdersSection } from '@/components/analytics/sections/orders';
import { OverviewSection } from '@/components/analytics/sections/overview';
import { PaymentsSection } from '@/components/analytics/sections/payments';
import { StaffSection } from '@/components/analytics/sections/staff';
import { TaxSection } from '@/components/analytics/sections/tax';
import { displayText as sharedDisplayText } from '@/lib/analytics/display';
import { rupees } from '@/lib/analytics/format';
import { SECTIONS, type Section, type SectionAnswer } from '@/lib/analytics/types';
import type { RestaurantDetail } from '@/lib/api/types';
import { billsAndNet, displayText } from '@/lib/format';

const STORE = '0193a111-0000-7000-8000-000000000001';
const PATH = `/businesses/${STORE}`;

const replace = vi.fn();
let search = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => PATH,
  useSearchParams: () => search,
  useParams: () => ({ id: STORE }),
}));

const store = (over: Partial<RestaurantDetail> = {}): RestaurantDetail => ({
  id: STORE,
  name: 'Eatinsta Test',
  status: 'ACTIVE',
  tenant: { id: 'tn000000-0000-7000-8000-000000000001', name: 'Eatinsta Test' },
  owner: { userId: 'u1', name: 'Asha Rao', phone: '+919999900001', email: null },
  adoptedAt: '2026-12-07T09:00:00.000Z',
  uploadStatus: 'ON',
  uploader: null,
  lastUploadAt: '2026-12-12T12:30:00.000Z',
  dataFrom: 20261101,
  dataTo: 20261212,
  last30: { bills: 41, netMinor: 1834500 },
  figures: { checked: 0, mismatched: 0 },
  devices: [],
  figureChecks: [],
  parked: [],
  erasedAt: null,
  erasedBy: null,
  ...over,
});

const ok = (data: unknown) =>
  new Response(JSON.stringify({ success: true, data }), { status: 200, headers: { 'content-type': 'application/json' } });
const fail = (status: number, code: string, message: string) =>
  new Response(JSON.stringify({ success: false, code, message }), { status, headers: { 'content-type': 'application/json' } });

interface Call {
  path: string;
  query: URLSearchParams;
}
let calls: Call[];
let detail: RestaurantDetail;
let sales: (section: Section, call: Call) => Response | Promise<Response>;

const ANALYTICS = new RegExp(`^/v1/platform/restaurants/${STORE}/analytics/([a-z]+)$`);
const salesCalls = () => calls.filter((c) => ANALYTICS.test(c.path));

beforeEach(() => {
  window.sessionStorage.clear();
  window.sessionStorage.setItem('eia.accessToken', 'access-1');
  search = new URLSearchParams();
  replace.mockReset();
  calls = [];
  detail = store();
  sales = (section) => ok(caseAnswer(section));
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const u = new URL(url);
      const call = { path: u.pathname, query: u.searchParams };
      calls.push(call);
      const m = ANALYTICS.exec(call.path);
      if (m) return sales(m[1] as Section, call);
      if (call.path === `/v1/platform/restaurants/${STORE}`) return ok(detail);
      return fail(404, 'NOT_FOUND', 'Not found');
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const salesCard = async () => {
  const heading = await screen.findByRole('heading', { level: 2, name: 'Sales' });
  return heading.closest('[data-section]') as HTMLElement;
};

const SHARED: { [S in Section]: (answer: SectionAnswer<S>) => React.ReactElement } = {
  overview: (a) => <OverviewSection answer={a} />,
  items: (a) => <ItemsSection answer={a} />,
  payments: (a) => <PaymentsSection answer={a} />,
  orders: (a) => <OrdersSection answer={a} />,
  staff: (a) => <StaffSection answer={a} />,
  adjustments: (a) => <AdjustmentsSection answer={a} />,
  tax: (a) => <TaxSection answer={a} />,
};

describe("a store's Sales", () => {
  it('the restaurant page shows the seven sections as tabs, with the period on the right', async () => {
    renderWithProviders(<SalesTab business={appDetail({ id: STORE })} />);
    const card = await salesCard();

    // The toolbar: the card's title, then the period picker in its actions (right).
    const toolbar = card.firstElementChild as HTMLElement;
    expect(within(toolbar).getByRole('heading', { name: 'Sales' })).toBeInTheDocument();
    const period = within(toolbar).getByRole('tablist', { name: 'Period' });
    expect(period.parentElement).toHaveClass('ml-auto');
    expect(within(period).getAllByRole('tab').map((t) => t.textContent)).toEqual(['Today', '7 days', '30 days']);
    expect(within(period).getByRole('tab', { name: '7 days' })).toHaveAttribute('aria-selected', 'true');

    // The tabs: under the toolbar, from the left, in Insights' rail order and words.
    const tabs = within(card).getByRole('navigation', { name: 'Sales sections' });
    expect(toolbar.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const links = within(tabs).getAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual(['Overview', 'Items', 'Payments', 'Orders', 'Staff', 'Discounts & voids', 'Tax']);
    expect(links.filter((l) => l.getAttribute('aria-current') === 'page').map((l) => l.textContent)).toEqual(['Overview']);

    // Overview by default, for 7 days.
    expect(await within(card).findByText('Net sales')).toBeInTheDocument();
    expect(salesCalls().map((c) => [c.path.split('/').at(-1), c.query.get('period')])).toEqual([['overview', '7d']]);
  });

  it('each section renders the shared component with the platform answer', async () => {
    for (const section of SECTIONS) {
      search = new URLSearchParams({ section, period: '7d' });
      calls = [];
      const { unmount } = renderWithProviders(<SalesTab business={appDetail({ id: STORE })} />);
      const card = await salesCard();
      const body = await waitFor(() => {
        const el = card.querySelector<HTMLElement>('[data-frame="analytics-body"]');
        expect(el).not.toBeNull();
        return el!;
      });

      // The platform route was asked, once, for this section and period.
      expect(salesCalls().map((c) => [c.path, c.query.get('period')])).toEqual([
        [`/v1/platform/restaurants/${STORE}/analytics/${section}`, '7d'],
      ]);

      // What the card shows is exactly the shared component's own render of that answer.
      const alone = render((SHARED[section] as (a: SectionAnswer) => React.ReactElement)(caseAnswer(section)));
      expect(body.textContent).toBe(alone.container.textContent);
      expect(body.querySelectorAll('[data-tile]').length).toBe(alone.container.querySelectorAll('[data-tile]').length);
      expect(body.querySelectorAll('table').length).toBe(alone.container.querySelectorAll('table').length);
      alone.unmount();
      unmount();
    }
  });

  it('the section and the period are kept in the URL', async () => {
    const user = userEvent.setup();
    search = new URLSearchParams({ tab: 'sales', section: 'tax', period: '30d' });
    renderWithProviders(<SalesTab business={appDetail({ id: STORE })} />);
    const card = await salesCard();

    // The URL picks the section and the period, and the API is asked for them.
    await within(card).findByRole('heading', { name: 'Documents' });
    expect(salesCalls().map((c) => [c.path.split('/').at(-1), c.query.get('period')])).toEqual([['tax', '30d']]);
    const tabs = within(card).getByRole('navigation', { name: 'Sales sections' });
    expect(within(tabs).getByRole('link', { name: 'Tax' })).toHaveAttribute('aria-current', 'page');
    expect(within(card).getByRole('tab', { name: '30 days' })).toHaveAttribute('aria-selected', 'true');

    // Each tab is a link that keeps the period.
    expect(within(tabs).getByRole('link', { name: 'Items' })).toHaveAttribute('href', `${PATH}?tab=sales&section=items&period=30d`);
    expect(within(tabs).getByRole('link', { name: 'Discounts & voids' })).toHaveAttribute(
      'href',
      `${PATH}?tab=sales&section=adjustments&period=30d`,
    );

    // Picking a period writes it to the URL and keeps the section, without scrolling.
    await user.click(within(card).getByRole('tab', { name: 'Today' }));
    expect(replace).toHaveBeenCalledWith(`${PATH}?tab=sales&section=tax&period=today`, { scroll: false });
  });

  it('a section or period the URL names wrongly falls back to Overview and 7 days, and is never sent', async () => {
    search = new URLSearchParams({ section: 'customers', period: '1y' });
    renderWithProviders(<SalesTab business={appDetail({ id: STORE })} />);
    const card = await salesCard();
    await within(card).findByText('Net sales');
    expect(salesCalls().map((c) => [c.path.split('/').at(-1), c.query.get('period')])).toEqual([['overview', '7d']]);
    expect(calls.some((c) => c.path.includes('customers') || c.query.get('period') === '1y')).toBe(false);
  });
});

describe('the Sales card keeps its states inside the same card', () => {
  it('loading, then an error with Try again, then the answer', async () => {
    const user = userEvent.setup();
    let release!: () => void;
    let attempt = 0;
    sales = (section) => {
      attempt += 1;
      if (attempt === 1) return new Promise<Response>((resolve) => (release = () => resolve(fail(500, 'INTERNAL', 'Something went wrong'))));
      return ok(caseAnswer(section));
    };
    renderWithProviders(<SalesTab business={appDetail({ id: STORE })} />);
    const card = await salesCard();

    expect(await within(card).findByText('Loading overview…')).toBeInTheDocument();
    release();
    const retry = await within(card).findByRole('button', { name: /Try again/ });
    expect(within(card).getByRole('navigation', { name: 'Sales sections' })).toBeInTheDocument();
    await user.click(retry);
    expect(await within(card).findByText('Net sales')).toBeInTheDocument();
    expect(salesCalls()).toHaveLength(2);
  });

  it('a store with nothing uploaded yet says it is waiting', async () => {
    sales = (section) => ok({ ...caseAnswer(section), restaurant: { ...CASES_RESTAURANT, dataFrom: null, dataTo: null } });
    renderWithProviders(<SalesTab business={appDetail({ id: STORE })} />);
    const card = await salesCard();
    expect(await within(card).findByText('Waiting for the first upload')).toBeInTheDocument();
    expect(within(card).getByText('Sales appear here a few minutes after the phone is online.')).toBeInTheDocument();
    expect(card.querySelector('[data-frame="analytics-body"]')).toBeNull();
  });

  it('an erased store asks for no sales and says they were erased', async () => {
    detail = store({ name: '', status: 'ERASED', uploadStatus: 'ERASED', erasedBy: 'ADMIN', erasedAt: '2026-12-10T10:00:00.000Z' });
    renderWithProviders(<SalesTab business={appDetail({ id: STORE })} />);
    const card = await salesCard();
    expect(within(card).getByText('Sales erased')).toBeInTheDocument();
    expect(within(card).queryByRole('navigation')).toBeNull();
    expect(salesCalls()).toHaveLength(0);
  });
});

describe('one formatter for both sites', () => {
  it("the store screens' money and names go through Insights' copied functions", () => {
    expect(billsAndNet(41, 1834500)).toBe(`41 bills · ${rupees(1834500)}`);
    expect(billsAndNet(1, -50050)).toBe('1 bill · −₹500.50');
    expect(billsAndNet(2, 8423105000)).toBe('2 bills · ₹8,42,31,050.00');
    expect(displayText).toBe(sharedDisplayText);
  });
});

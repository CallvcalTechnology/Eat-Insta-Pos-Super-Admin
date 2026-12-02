// From eatinsta-insights 46d1839 (test/overview.test.tsx); keep in step.
// Overview from the shared sales cases: the eight tiles and their changes, the
// daily chart against the previous period, the hours from the business day's
// start, dated-ahead bills told about, and a table behind every chart.

import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from './utils';
import { caseAnswer } from './cases';
import { OverviewSection } from '@/components/analytics/sections/overview';
import { changeOf, dayLabel, hourLabel, milli, rupees, rupeesWhole, tenthsText } from '@/lib/analytics/format';

const tile = (label: string) => document.querySelector<HTMLElement>(`[data-tile="${label}"]`)!;

describe('Overview', () => {
  it("the overview shows the eight tiles from the cases' answer, with their changes", () => {
    const answer = caseAnswer('overview');
    renderWithProviders(<OverviewSection answer={answer} />);
    const { current: c, previous: p } = answer;

    const expected: [string, string, number, number][] = [
      ['Net sales', rupeesWhole(c.netMinor), c.netMinor, p.netMinor],
      ['Bills', String(c.bills), c.bills, p.bills],
      ['Average bill', rupeesWhole(c.averageBillMinor), c.averageBillMinor, p.averageBillMinor],
      ['Items per bill', milli(c.itemsPerBillMilli), c.itemsPerBillMilli, p.itemsPerBillMilli],
      ['Discounts', rupeesWhole(c.discountMinor), c.discountMinor, p.discountMinor],
      ['Voids', rupeesWhole(c.voidedMinor), c.voidedMinor, p.voidedMinor],
      ['Refunds', rupeesWhole(c.refundsMinor), c.refundsMinor, p.refundsMinor],
      ['On credit', rupeesWhole(c.onAccountMinor), c.onAccountMinor, p.onAccountMinor],
    ];
    expect(document.querySelectorAll('[data-tile]')).toHaveLength(8);
    for (const [label, value, now, before] of expected) {
      const t = tile(label);
      expect(within(t).getByText(label)).toBeInTheDocument();
      expect(within(t).getByText(value)).toBeInTheDocument();
      const change = changeOf(now, before);
      if (change === null) expect(t).toHaveTextContent('New');
      else expect(t).toHaveTextContent(`${tenthsText(change)} vs previous`);
    }

    // Hand anchors from the cases (7 days to 12 Dec 2026 against the 7 before).
    expect(tile('Net sales')).toHaveTextContent('₹2,073');
    expect(tile('Net sales')).toHaveTextContent('▲ Up 319.6% vs previous'); // 2,073 against 494
    expect(tile('Bills')).toHaveTextContent('▲ Up 300.0% vs previous'); // 8 against 2
    expect(tile('Average bill')).toHaveTextContent('₹262'); // 261.75, half up
    expect(tile('Items per bill')).toHaveTextContent('2.4');
    expect(tile('Items per bill')).toHaveTextContent('▼ Down 20.8% vs previous'); // 2.375 against 3
    expect(tile('Voids')).toHaveTextContent('New'); // none in the previous period
    expect(tile('On credit')).toHaveTextContent('New');
    // A rise in voids is bad news; a rise in net sales is good news.
    expect(within(tile('Net sales')).getByText(/vs previous/).closest('span')).toHaveClass('text-success');
    expect(within(tile('Discounts')).getByText(/vs previous/).closest('span')).toHaveClass('text-danger');
  });

  it('the daily chart draws this period against the previous one, aligned by day', () => {
    const answer = caseAnswer('overview');
    renderWithProviders(<OverviewSection answer={answer} />);
    const table = screen.getByRole('table', { name: 'Net sales by day, this period against the previous one' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(answer.days.length);
    answer.days.forEach((d, i) => {
      const cells = Array.from(rows[i]!.querySelectorAll('th, td'));
      // Each day's row holds that day and the previous period's matching day, side by side.
      expect(cells.map((c) => c.textContent)).toEqual([dayLabel(d.businessDate), rupees(d.netMinor), rupees(d.previousNetMinor)]);
    });
    // Two lines of the same length, and a legend naming both.
    const svg = screen.getByRole('group', { name: 'Net sales by day, this period against the previous one' });
    const lines = Array.from(svg.querySelectorAll('path[fill="none"]'));
    expect(lines).toHaveLength(2);
    for (const l of lines) expect((l.getAttribute('d')!.match(/[ML]/g) ?? []).length).toBe(answer.days.length);
    expect(screen.getByRole('list', { name: 'Legend' })).toHaveTextContent('This period');
    expect(screen.getByRole('list', { name: 'Legend' })).toHaveTextContent('Previous period');
    // 12 Dec, the last day: ₹1,485.00 this period against ₹0.00.
    expect(rows.at(-1)).toHaveTextContent('12 Dec₹1,485.00₹0.00');
  });

  it("the hour chart labels hours from the business day's start, and shows the unreliable-hours footnote", () => {
    const answer = caseAnswer('overview');
    const { unmount } = renderWithProviders(<OverviewSection answer={answer} />);
    const table = screen.getByRole('table', { name: 'Billed by hour of the business day' });
    const heads = within(table).getAllByRole('rowheader').map((h) => h.textContent);
    // The cases' cutoff is 05:00, so the business day starts at 5 AM and ends at 4 AM.
    expect(heads).toHaveLength(24);
    expect(heads[0]).toBe('5 AM');
    expect(heads[23]).toBe('4 AM');
    expect(heads).toEqual(answer.hours.map((h) => hourLabel(h.clockHour)));
    // The 01:30 bills belong to the end of the business day, not its start.
    expect(within(table).getByRole('rowheader', { name: '1 AM' }).closest('tr')).toHaveTextContent('₹930.00');
    // One bill's clock disagreed: said once, in the singular.
    expect(answer.hoursUnreliable).toBe(1);
    expect(
      screen.getByText('1 bill had a phone clock that disagreed with its business day; its hour may be wrong'),
    ).toBeInTheDocument();
    unmount();

    renderWithProviders(<OverviewSection answer={{ ...answer, hoursUnreliable: 3 }} />);
    expect(
      screen.getByText('3 bills had a phone clock that disagreed with their business day; their hours may be wrong'),
    ).toBeInTheDocument();
  });

  it('dated-ahead bills are told about, never hidden', () => {
    const answer = caseAnswer('overview');
    expect(answer.aheadBills).toBe(1);
    const { unmount } = renderWithProviders(<OverviewSection answer={answer} />);
    expect(screen.getByRole('status')).toHaveTextContent("1 bill is dated after today. Check the phone's date and time.");
    unmount();

    const many = renderWithProviders(<OverviewSection answer={{ ...answer, aheadBills: 4 }} />);
    expect(screen.getByRole('status')).toHaveTextContent("4 bills are dated after today. Check the phone's date and time.");
    many.unmount();

    renderWithProviders(<OverviewSection answer={{ ...answer, aheadBills: 0 }} />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('every chart has a table for screen readers', () => {
    renderWithProviders(<OverviewSection answer={caseAnswer('overview')} />);
    const charts = document.querySelectorAll('svg[role="group"]');
    const tables = document.querySelectorAll('table.sr-only');
    expect(charts).toHaveLength(3);
    expect(tables).toHaveLength(3);
    for (const svg of Array.from(charts)) {
      const name = svg.getAttribute('aria-label')!;
      expect(screen.getByRole('table', { name })).toHaveClass('sr-only');
    }
    // The weekday table names every weekday, Monday first.
    const weekdays = within(screen.getByRole('table', { name: 'Average net sales by weekday, last 28 days' }))
      .getAllByRole('rowheader')
      .map((h) => h.textContent);
    expect(weekdays).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    // No markup from data. React never emits a `dangerouslySetInnerHTML`
    // ATTRIBUTE, so looking for one could not fail and proved nothing (the
    // websites' security review, finding 8): the real guard is the eslint rule
    // `react/no-danger`, which each site pins with a lint probe of its own.
    // What is worth asserting here is that nothing on the page is an element
    // only raw HTML could have put there.
    expect(document.querySelectorAll('script, img, iframe, object, embed')).toHaveLength(0);
  });
});

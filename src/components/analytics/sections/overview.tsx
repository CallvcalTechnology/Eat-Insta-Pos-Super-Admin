// From eatinsta-insights 830a345 (src/components/analytics/sections/overview.tsx); keep in step.
'use client';

/**
 * Overview: a store's sales for the period against the period before
 * (EATINSTA_M2A_INSIGHTS_PLAN I2, D5 `Overview`). Both sites render it from the
 * same answer (M2a-R36).
 *
 *   Net sales · Bills · Average bill · Items per bill        (StatTile ×4)
 *   Discounts · Voids · Refunds · On credit                  (StatTile ×4)
 *   "<n> bills are dated after today…"                       (only when there are)
 *   Sales by day                                             (this period against the previous)
 *   Sales by hour · Busiest days                             (columns)
 */

import * as React from 'react';
import { ChartCard } from '@/components/analytics/chart-card';
import { BarChart } from '@/components/analytics/charts/bar-chart';
import { CURRENT_COLOR, LineChart, PREVIOUS_COLOR } from '@/components/analytics/charts/line-chart';
import { Notice } from '@/components/analytics/notice';
import { StatRow, StatTile } from '@/components/analytics/stat-tile';
import {
  changeOf,
  count,
  dayLabel,
  hourLabel,
  milli,
  plural,
  rupees,
  rupeesCompact,
  rupeesWhole,
  weekdayLabel,
} from '@/lib/analytics/format';
import type { Overview } from '@/lib/analytics/types';

export const CURRENT_NAME = 'This period';
export const PREVIOUS_NAME = 'Previous period';

/** "<n> bills are dated after today. Check the phone's date and time." */
export function aheadText(n: number): string {
  return n === 1
    ? "1 bill is dated after today. Check the phone's date and time."
    : `${count(n)} bills are dated after today. Check the phone's date and time.`;
}

/** "<n> bills had a phone clock that disagreed with their business day; their hours may be wrong" */
export function unreliableHoursText(n: number): string {
  return n === 1
    ? '1 bill had a phone clock that disagreed with its business day; its hour may be wrong'
    : `${count(n)} bills had a phone clock that disagreed with their business day; their hours may be wrong`;
}

export function OverviewSection({ answer }: { answer: Overview }) {
  const { current: c, previous: p } = answer;

  return (
    <div className="space-y-4">
      <StatRow>
        <StatTile label="Net sales" value={rupeesWhole(c.netMinor)} change={changeOf(c.netMinor, p.netMinor)} hint="Billed less refunds" />
        <StatTile label="Bills" value={count(c.bills)} change={changeOf(c.bills, p.bills)} />
        <StatTile
          label="Average bill"
          value={rupeesWhole(c.averageBillMinor)}
          change={changeOf(c.averageBillMinor, p.averageBillMinor)}
        />
        <StatTile
          label="Items per bill"
          value={milli(c.itemsPerBillMilli)}
          change={changeOf(c.itemsPerBillMilli, p.itemsPerBillMilli)}
          hint={`${count(c.itemsQty)} sold`}
        />
      </StatRow>
      <StatRow>
        <StatTile
          label="Discounts"
          value={rupeesWhole(c.discountMinor)}
          change={changeOf(c.discountMinor, p.discountMinor)}
          hint={`On ${plural(c.discountedBills, 'bill', 'bills')}`}
          upIsGood={false}
        />
        <StatTile
          label="Voids"
          value={rupeesWhole(c.voidedMinor)}
          change={changeOf(c.voidedMinor, p.voidedMinor)}
          hint={plural(c.voidedBills, 'bill', 'bills')}
          upIsGood={false}
        />
        <StatTile
          label="Refunds"
          value={rupeesWhole(c.refundsMinor)}
          change={changeOf(c.refundsMinor, p.refundsMinor)}
          upIsGood={false}
        />
        <StatTile
          label="On credit"
          value={rupeesWhole(c.onAccountMinor)}
          change={changeOf(c.onAccountMinor, p.onAccountMinor)}
          hint="To be paid later"
          upIsGood={false}
        />
      </StatRow>

      {answer.aheadBills > 0 ? <Notice>{aheadText(answer.aheadBills)}</Notice> : null}

      <ChartCard
        title="Sales by day"
        legend={[
          { label: CURRENT_NAME, color: CURRENT_COLOR },
          { label: PREVIOUS_NAME, color: PREVIOUS_COLOR },
        ]}
      >
        <LineChart
          caption="Net sales by day, this period against the previous one"
          labelHeader="Day"
          currentName={CURRENT_NAME}
          previousName={PREVIOUS_NAME}
          tick={rupeesCompact}
          points={answer.days.map((d) => ({
            key: String(d.businessDate),
            label: dayLabel(d.businessDate),
            current: d.netMinor,
            previous: d.previousNetMinor,
            currentText: rupees(d.netMinor),
            previousText: rupees(d.previousNetMinor),
          }))}
        />
      </ChartCard>

      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard
          title="Sales by hour"
          className="xl:col-span-2"
          footnote={answer.hoursUnreliable > 0 ? unreliableHoursText(answer.hoursUnreliable) : undefined}
        >
          <BarChart
            caption="Billed by hour of the business day"
            labelHeader="Hour"
            valueHeader="Billed"
            detailHeader="Bills"
            tick={rupeesCompact}
            data={answer.hours.map((h) => ({
              key: String(h.index),
              label: hourLabel(h.clockHour),
              value: h.billedMinor,
              valueText: rupees(h.billedMinor),
              detail: plural(h.bills, 'bill', 'bills'),
            }))}
          />
        </ChartCard>
        <ChartCard title="Busiest days" footnote="Average net sales on each weekday, over the 28 days ending today.">
          <BarChart
            caption="Average net sales by weekday, last 28 days"
            labelHeader="Weekday"
            labelPx={30}
            valueHeader="Average net sales"
            detailHeader="Days"
            tick={rupeesCompact}
            data={answer.weekdays.map((w) => ({
              key: String(w.weekday),
              label: weekdayLabel(w.weekday),
              value: w.averageNetMinor,
              valueText: rupees(w.averageNetMinor),
              detail: plural(w.days, 'day', 'days'),
            }))}
          />
        </ChartCard>
      </div>
    </div>
  );
}

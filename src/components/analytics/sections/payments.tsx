// From eatinsta-insights 830a345 (src/components/analytics/sections/payments.tsx); keep in step.
'use client';

/**
 * Payments: how the period's bills were paid (EATINSTA_M2A_INSIGHTS_PLAN I2,
 * D5 `Payments`). One card: a table of Method, Bills, Amount, Share (with a
 * thin share bar) and Previous, in the server's order; under each method, the
 * store's own names for it when they say more than the method does (two UPI
 * apps, say); the totals; then the "On credit" line.
 *
 * Methods use the app's words (labels.ts): ON_ACCOUNT reads "On credit".
 * Amounts are charges less refunds, as the server sends them.
 */

import * as React from 'react';
import { paymentKindLabel } from '@/components/analytics/labels';
import { TotalRow } from '@/components/analytics/total-row';
import { SectionCard } from '@/components/frame/detail-page';
import { CardFooter } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { displayText } from '@/lib/analytics/display';
import { count, fractionOf, rupees, shareOf } from '@/lib/analytics/format';
import type { Payments } from '@/lib/analytics/types';

/** A share as a thin bar and its figure: the meter's track is a lighter step of the bar's own hue. */
export function ShareBar({ part, whole }: { part: number; whole: number }) {
  const text = shareOf(part, whole);
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <span aria-hidden className="hidden h-2 w-20 overflow-hidden rounded-full bg-brand-100 sm:block">
        <span className="block h-2 rounded-full bg-primary" style={{ width: `${fractionOf(part, whole) * 100}%` }} />
      </span>
      <span className="w-12 text-right tabular">{text}</span>
    </span>
  );
}

export function PaymentsSection({ answer, title = 'Payments' }: { answer: Payments; title?: string }) {
  const namesOf = (kind: string) => {
    const names = answer.names.filter((n) => n.kind === kind);
    // One name that is the method's own word adds nothing ("Cash" under Cash).
    if (names.length === 1 && names[0]!.name.trim() === paymentKindLabel(kind)) return [];
    return names;
  };
  const totalCount = answer.methods.reduce((sum, m) => sum + m.count, 0);

  return (
    <SectionCard title={title} flush>
      {answer.methods.length === 0 ? (
        <EmptyState title="No payments in this period" />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Method</TH>
              <TH align="right">Bills</TH>
              <TH align="right">Amount</TH>
              <TH align="right">Share</TH>
              <TH align="right">Previous</TH>
            </tr>
          </THead>
          <tbody>
            {answer.methods.map((m) => (
              <React.Fragment key={m.kind}>
                <TR data-kind={m.kind}>
                  <TD className="whitespace-nowrap font-medium">{paymentKindLabel(m.kind)}</TD>
                  <TD align="right" className="tabular">{count(m.count)}</TD>
                  <TD align="right" className="tabular">{rupees(m.amountMinor)}</TD>
                  <TD align="right" className="text-fg-muted">
                    <ShareBar part={m.amountMinor} whole={answer.totalMinor} />
                  </TD>
                  <TD align="right" className="tabular text-fg-muted">{rupees(m.previousAmountMinor)}</TD>
                </TR>
                {namesOf(m.kind).map((n, i) => (
                  <TR key={`${m.kind}\u0000${i}`} data-name-of={m.kind}>
                    <TD className="pl-8 text-fg-muted">{displayText(n.name, 'Unnamed')}</TD>
                    <TD />
                    <TD align="right" className="tabular text-fg-muted">{rupees(n.amountMinor)}</TD>
                    <TD />
                    <TD />
                  </TR>
                ))}
              </React.Fragment>
            ))}
            <TotalRow cells={[count(totalCount), rupees(answer.totalMinor), '', rupees(answer.previousTotalMinor)]} />
          </tbody>
        </Table>
      )}
      <CardFooter className="text-sm">
        <span className="text-fg-muted">On credit: bills to be paid later (charged less refunded)</span>
        <span data-figure="on-credit" className="ml-auto tabular font-semibold text-fg">{rupees(answer.onAccountMinor)}</span>
      </CardFooter>
    </SectionCard>
  );
}

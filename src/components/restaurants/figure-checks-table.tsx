/**
 * A store's figure checks (M2a-R13, §6.10): the latest 35 business dates the
 * phone asked about. Mismatches first, then newest first. The phone's figures
 * and Eatinsta's (the server's) sit side by side, bills and net in each.
 *
 * A date can differ with equal totals (a missing invoice line shows only in the
 * fact counts, [F5]), so a mismatch also says which compared fields differ, in
 * the server's own comparison: payment kinds and order types with zero entries
 * dropped, series by ID, every fact count, and the server's linesShort flag.
 */

import * as React from 'react';
import { FigureMatchBadge } from '@/components/status/badges';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { billsAndNet, formatBusinessDate } from '@/lib/format';
import type { DayFigures, FigureCheck } from '@/lib/api/types';

/** Mismatches first, then the newest date first. Never mutates its input. */
export function sortChecks(checks: readonly FigureCheck[]): FigureCheck[] {
  return [...checks].sort((a, b) => Number(a.match) - Number(b.match) || b.businessDate - a.businessDate);
}

const nonZero = (r: Record<string, number> | undefined) =>
  JSON.stringify(
    Object.entries(r ?? {})
      .filter(([, v]) => v !== 0)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
const seriesKey = (s: DayFigures['series'] | undefined) =>
  JSON.stringify(
    [...(s ?? [])]
      .sort((a, b) => (a.seriesId < b.seriesId ? -1 : a.seriesId > b.seriesId ? 1 : 0))
      .map((x) => [x.seriesId, x.highestNumber, x.bills]),
  );
const factsKey = (f: Record<string, number> | undefined) =>
  JSON.stringify(Object.entries(f ?? {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

/** The compared fields where the phone and Eatinsta disagree, in a few words. */
export function differences(phone: DayFigures, server: DayFigures): string[] {
  const out: string[] = [];
  if (phone.bills !== server.bills) out.push('bills');
  if (phone.billedMinor !== server.billedMinor) out.push('billed');
  if (phone.refundsMinor !== server.refundsMinor) out.push('refunds');
  if (phone.netMinor !== server.netMinor) out.push('net');
  if (phone.taxMinor !== server.taxMinor) out.push('tax');
  if (nonZero(phone.paymentsByKind) !== nonZero(server.paymentsByKind)) out.push('payments');
  if (nonZero(phone.billsByType) !== nonZero(server.billsByType)) out.push('order types');
  if (seriesKey(phone.series) !== seriesKey(server.series)) out.push('series');
  if (factsKey(phone.facts) !== factsKey(server.facts)) out.push('fact counts');
  if (server.linesShort) out.push('lines short');
  return out;
}

export function FigureChecksTable({ checks }: { checks: readonly FigureCheck[] }) {
  return (
    <Table>
      <THead>
        <tr>
          <TH>Date</TH>
          <TH>Match</TH>
          <TH>Phone</TH>
          <TH>Eatinsta</TH>
        </tr>
      </THead>
      <tbody>
        {sortChecks(checks).map((c) => {
          const diff = c.match ? [] : differences(c.phone, c.server);
          return (
            <TR key={c.businessDate}>
              <TD className="whitespace-nowrap">{formatBusinessDate(c.businessDate)}</TD>
              <TD>
                <FigureMatchBadge match={c.match} />
                {diff.length > 0 ? <span className="mt-1 block text-xs text-fg-muted">in {diff.join(', ')}</span> : null}
              </TD>
              <TD className="whitespace-nowrap tabular">{billsAndNet(c.phone.bills, c.phone.netMinor)}</TD>
              <TD className="whitespace-nowrap tabular">{billsAndNet(c.server.bills, c.server.netMinor)}</TD>
            </TR>
          );
        })}
      </tbody>
    </Table>
  );
}

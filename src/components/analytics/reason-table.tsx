// From eatinsta-insights 830a345 (src/components/analytics/reason-table.tsx); keep in step.
// A list of reasons (voids, refunds, cancellations) as a table in its own card:
// Reason, Count, Value. "No reason given" is a reason like any other; names
// come from the phone's cancel reasons, so they go through displayText.

import * as React from 'react';
import { SectionCard } from '@/components/frame/detail-page';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { displayText } from '@/lib/analytics/display';
import { count, rupees } from '@/lib/analytics/format';
import type { ReasonRow } from '@/lib/analytics/types';

/** A table body's one row when there is nothing to list, inside the same table. */
export function NoneRow({ columns, children = 'None in this period' }: { columns: number; children?: React.ReactNode }) {
  return (
    <TR className="hover:bg-transparent">
      <TD colSpan={columns} className="text-fg-muted">
        {children}
      </TD>
    </TR>
  );
}

export function ReasonTable({
  title,
  reasons,
  valueHeader = 'Value',
}: {
  title: string;
  reasons: ReasonRow[];
  valueHeader?: string;
}) {
  return (
    <SectionCard title={title} flush>
      <Table>
        <THead>
          <tr>
            <TH>Reason</TH>
            <TH align="right">Count</TH>
            <TH align="right">{valueHeader}</TH>
          </tr>
        </THead>
        <tbody>
          {reasons.length === 0 ? (
            <NoneRow columns={3} />
          ) : (
            reasons.map((r, i) => (
              <TR key={`${r.reason}\u0000${i}`}>
                <TD>{displayText(r.reason, 'Unknown')}</TD>
                <TD align="right" className="tabular">{count(r.count)}</TD>
                <TD align="right" className="tabular">{rupees(r.amountMinor)}</TD>
              </TR>
            ))
          )}
        </tbody>
      </Table>
    </SectionCard>
  );
}

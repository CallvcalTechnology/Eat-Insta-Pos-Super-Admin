// From eatinsta-insights 830a345 (src/components/analytics/total-row.tsx); keep in step.
// A table's totals, as its last row: "Total" in the first column, the figures
// right-aligned under theirs, on the header's muted surface. One component, so
// every analytics table totals the same way.

import * as React from 'react';
import { TD, TR } from '@/components/ui/table';

export function TotalRow({ label = 'Total', cells }: { label?: string; cells: string[] }) {
  return (
    <TR data-row="total" className="bg-surface-muted hover:bg-surface-muted">
      <TD className="font-semibold">{label}</TD>
      {cells.map((c, i) => (
        <TD key={i} align="right" className="tabular font-semibold">
          {c}
        </TD>
      ))}
    </TR>
  );
}

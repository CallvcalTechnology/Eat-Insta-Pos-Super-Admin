// From eatinsta-insights 830a345 (src/components/analytics/legend.tsx); keep in step.
// A chart's legend, in its card's toolbar (ChartCard). Line keys for lines,
// small squares for bars, as the marks are drawn; the words wear text ink,
// never the series colour (dataviz: labels and legend).

import * as React from 'react';

export interface LegendItem {
  label: string;
  /** A CSS colour (a theme token, e.g. `var(--primary)`). */
  color: string;
  mark?: 'line' | 'square';
}

export function Legend({ items }: { items: LegendItem[] }) {
  return (
    <ul aria-label="Legend" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={it.mark === 'square' ? 'size-2.5 rounded-[3px]' : 'h-0.5 w-3.5 rounded-full'}
            style={{ background: it.color }}
          />
          {it.label}
        </li>
      ))}
    </ul>
  );
}

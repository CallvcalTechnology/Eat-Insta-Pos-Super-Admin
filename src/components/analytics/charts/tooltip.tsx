// From eatinsta-insights 830a345 (src/components/analytics/charts/tooltip.tsx); keep in step.
'use client';

// The charts' one tooltip: values lead, names follow, a short line key per
// series (dataviz: interaction). Drawn as the app's Tooltip is (ui/tooltip.tsx:
// the inverse ink, 12px, elev-3), positioned over the chart, never in the way
// of the pointer. Every value in it is also in the chart's table.

import * as React from 'react';

export interface TooltipRow {
  value: string;
  name?: string;
  /** A CSS colour for the row's line key (a token), or none. */
  color?: string;
}

export function ChartTooltip({
  x,
  y,
  width,
  title,
  rows,
}: {
  x: number;
  y: number;
  /** The chart's width, so the tooltip never leaves it. */
  width: number;
  title: string;
  rows: TooltipRow[];
}) {
  const left = Math.min(Math.max(x, 70), Math.max(70, width - 70));
  return (
    <div
      role="presentation"
      className="pointer-events-none absolute z-10 min-w-28 -translate-x-1/2 -translate-y-full rounded-md bg-fg px-2.5 py-1.5 text-xs text-fg-inverse shadow-elev-3"
      style={{ left, top: Math.max(0, y - 8) }}
    >
      <p className="mb-0.5 text-[11px] opacity-80">{title}</p>
      {rows.map((r, i) => (
        <p key={i} className="flex items-center gap-1.5 whitespace-nowrap">
          {r.color ? <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: r.color }} /> : null}
          <span className="tabular font-semibold">{r.value}</span>
          {r.name ? <span className="opacity-80">{r.name}</span> : null}
        </p>
      ))}
    </div>
  );
}

'use client';

/**
 * A share of a whole: a ring with the figures printed beside every name (Callvcal's SharePie).
 *
 * Colours are --cat-1..5 by slot, never cycled; the tail the server folds into "Other" is neutral.
 * A ring cannot separate close values, so the legend carries each figure and percentage: that is
 * also what makes the palette's lighter steps legal (dataviz). Hovering or focusing either end
 * highlights the other.
 */

import * as React from 'react';
import type { Share } from '@/lib/api/types';
import { cn } from '@/lib/utils';

const SIZE = 168;
const R_OUT = 74;
const R_IN = 49;
/** 2px of surface between slices. */
const GAP = 2;
const OTHER = 'var(--fg-subtle)';

const colorOf = (s: Share, i: number) => (s.isOther ? OTHER : `var(--cat-${i + 1})`);
const at = (r: number, a: number) => `${(SIZE / 2 + r * Math.sin(a)).toFixed(2)},${(SIZE / 2 - r * Math.cos(a)).toFixed(2)}`;

function slicePath(from: number, to: number): string {
  // A whole ring cannot be drawn as one arc.
  const end = Math.min(to, from + 2 * Math.PI - 0.0001);
  const large = end - from > Math.PI ? 1 : 0;
  return `M${at(R_OUT, from)}A${R_OUT},${R_OUT} 0 ${large} 1 ${at(R_OUT, end)}L${at(R_IN, end)}A${R_IN},${R_IN} 0 ${large} 0 ${at(R_IN, from)}Z`;
}

export function ShareRing({ caption, data, format, empty }: { caption: string; data: readonly Share[]; format: (v: number) => string; empty: string }) {
  const [active, setActive] = React.useState<string | null>(null);
  const rows = data.filter((d) => d.value > 0);
  if (rows.length === 0) return <p className="py-6 text-center text-[12px] text-fg-subtle">{empty}</p>;

  const total = rows.reduce((n, d) => n + d.value, 0);
  const percent = (v: number) => Math.round((v / total) * 100);
  const starts = rows.map((_, i) => rows.slice(0, i).reduce((n, d) => n + d.value, 0));
  const angle = (v: number) => (v / total) * 2 * Math.PI;
  const shown = rows.find((r) => r.key === active);

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <svg aria-hidden viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} className="shrink-0" onPointerLeave={() => setActive(null)}>
        {rows.map((r, i) => (
          <path
            key={r.key}
            d={slicePath(angle(starts[i]!), angle(starts[i]! + r.value))}
            fill={colorOf(r, i)}
            stroke="var(--surface)"
            strokeWidth={rows.length > 1 ? GAP : 0}
            opacity={active && active !== r.key ? 0.35 : 1}
            onPointerEnter={() => setActive(r.key)}
          />
        ))}
        <text x={SIZE / 2} y={SIZE / 2 - 2} textAnchor="middle" className="fill-fg text-[17px] font-extrabold">
          {shown ? `${percent(shown.value)}%` : format(total)}
        </text>
        <text x={SIZE / 2} y={SIZE / 2 + 15} textAnchor="middle" className="fill-fg-subtle text-[10.5px]">
          {shown ? 'of the total' : 'Total'}
        </text>
      </svg>
      <ul aria-label={caption} className="w-full min-w-0 flex-1 space-y-0.5">
        {rows.map((r, i) => (
          <li key={r.key}>
            <button
              type="button"
              onPointerEnter={() => setActive(r.key)}
              onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(r.key)}
              onBlur={() => setActive(null)}
              className={cn('flex w-full cursor-default items-center gap-2 rounded-[6px] px-1.5 py-1 text-left text-[12px]', active === r.key && 'bg-surface-muted')}
            >
              <span aria-hidden className="size-2.5 shrink-0 rounded-[3px]" style={{ background: colorOf(r, i) }} />
              <span className="min-w-0 flex-1 truncate text-fg-muted" title={r.name}>
                {r.name}
              </span>
              <span className="tabular shrink-0 font-semibold text-fg">{format(r.value)}</span>
              <span className="tabular w-9 shrink-0 text-right text-fg-subtle">{percent(r.value)}%</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

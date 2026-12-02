// From eatinsta-insights 830a345 (src/components/analytics/charts/line-chart.tsx); keep in step.
'use client';

/**
 * This period against the previous one, hand-drawn in SVG (M2a-R34): the
 * Overview's "Sales by day".
 *
 * Marks (dataviz): 2px lines with round joins; this period in the brand
 * colour with a 10% wash under it and an end dot (r 4, a 2px surface ring);
 * the previous period in the subtle ink, the de-emphasised series ("highlight
 * one, grey the rest"). Validated: brand-600 against fg-subtle on the white
 * surface, ΔE 25 under protanopia, 27.6 for normal vision, both ≥ 3:1 (the
 * grey fails only the chroma floor, which is the point of a de-emphasised
 * series). The legend in the card's toolbar names both.
 *
 * Reading it: a crosshair snaps to the nearest day under the pointer and the
 * tooltip lists both periods; the plot is one focus stop whose arrow keys move
 * the crosshair. The same values are in a table for screen readers.
 */

import * as React from 'react';
import { labelEvery, niceTicks } from './scale';
import { ChartTooltip } from './tooltip';
import { useWidth } from './use-width';

export interface LinePoint {
  key: string;
  /** The axis label ("12 Dec"). */
  label: string;
  current: number;
  previous: number;
  currentText: string;
  previousText: string;
}

export const CURRENT_COLOR = 'var(--primary)';
export const PREVIOUS_COLOR = 'var(--fg-subtle)';

const HEIGHT = 220;
const M = { top: 12, right: 16, bottom: 26, left: 52 };

export function LineChart({
  caption,
  points,
  tick,
  unit = 100,
  labelHeader,
  currentName,
  previousName,
}: {
  caption: string;
  points: LinePoint[];
  tick: (value: number) => string;
  unit?: number;
  labelHeader: string;
  currentName: string;
  previousName: string;
}) {
  const [box, width] = useWidth<HTMLDivElement>(640);
  const [active, setActive] = React.useState<number | null>(null);

  const ticks = niceTicks(Math.max(0, ...points.flatMap((p) => [p.current, p.previous])), unit);
  const top = ticks[ticks.length - 1]!;
  const plotW = Math.max(0, width - M.left - M.right);
  const plotH = HEIGHT - M.top - M.bottom;
  const n = points.length;
  const xOf = (i: number) => (n <= 1 ? M.left + plotW / 2 : M.left + (plotW * i) / (n - 1));
  const yOf = (v: number) => M.top + plotH - (top > 0 ? (Math.max(0, v) / top) * plotH : 0);
  const path = (pick: (p: LinePoint) => number) =>
    points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(pick(p)).toFixed(1)}`).join('');
  const area =
    n > 1 ? `${path((p) => p.current)}L${xOf(n - 1).toFixed(1)},${yOf(0)}L${xOf(0).toFixed(1)},${yOf(0)}Z` : '';
  const every = labelEvery(n, plotW, 48);

  const nearest = (clientX: number, rect: DOMRect) => {
    if (n === 0) return null;
    const x = ((clientX - rect.left) / rect.width) * width;
    if (n === 1) return 0;
    return Math.min(n - 1, Math.max(0, Math.round(((x - M.left) / plotW) * (n - 1))));
  };

  const shown = active !== null ? points[active] : undefined;

  return (
    <div ref={box} className="relative w-full">
      <svg
        role="group"
        aria-label={caption}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        width="100%"
        height={HEIGHT}
        className="block overflow-visible"
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={M.left}
              x2={width - M.right}
              y1={yOf(t)}
              y2={yOf(t)}
              stroke="var(--border)"
              strokeWidth={1}
              shapeRendering="crispEdges"
            />
            <text x={M.left - 8} y={yOf(t)} dy="0.32em" textAnchor="end" className="tabular fill-fg-subtle text-[11px]">
              {tick(t)}
            </text>
          </g>
        ))}
        {points.map((p, i) =>
          i % every === 0 ? (
            <text key={p.key} x={xOf(i)} y={HEIGHT - 8} textAnchor="middle" className="fill-fg-subtle text-[11px]">
              {p.label}
            </text>
          ) : null,
        )}

        {area ? <path d={area} fill={CURRENT_COLOR} fillOpacity={0.1} /> : null}
        <path d={path((p) => p.previous)} fill="none" stroke={PREVIOUS_COLOR} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <path d={path((p) => p.current)} fill="none" stroke={CURRENT_COLOR} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {n > 0 ? (
          <circle cx={xOf(n - 1)} cy={yOf(points[n - 1]!.current)} r={4} fill={CURRENT_COLOR} stroke="var(--surface)" strokeWidth={2} />
        ) : null}

        {shown && active !== null ? (
          <g>
            <line
              x1={xOf(active)}
              x2={xOf(active)}
              y1={M.top}
              y2={M.top + plotH}
              stroke="var(--border-strong)"
              strokeWidth={1}
              shapeRendering="crispEdges"
            />
            <circle cx={xOf(active)} cy={yOf(shown.previous)} r={4} fill={PREVIOUS_COLOR} stroke="var(--surface)" strokeWidth={2} />
            <circle cx={xOf(active)} cy={yOf(shown.current)} r={4} fill={CURRENT_COLOR} stroke="var(--surface)" strokeWidth={2} />
          </g>
        ) : null}

        {/* The crosshair's target: the whole plot, so the reader aims at a day, not at a 2px line. */}
        <rect
          x={M.left - 8}
          y={M.top}
          width={plotW + 16}
          height={plotH}
          fill="transparent"
          tabIndex={0}
          role="img"
          aria-label={`${caption}. Use the arrow keys to read each day.`}
          className="cursor-crosshair outline-none focus-visible:stroke-[var(--ring)] focus-visible:[stroke-width:2]"
          onPointerMove={(e) => setActive(nearest(e.clientX, e.currentTarget.ownerSVGElement!.getBoundingClientRect()))}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive((a) => a ?? (n > 0 ? n - 1 : null))}
          onBlur={() => setActive(null)}
          onKeyDown={(e) => {
            if (n === 0) return;
            if (e.key === 'ArrowLeft') setActive((a) => Math.max(0, (a ?? n - 1) - 1));
            else if (e.key === 'ArrowRight') setActive((a) => Math.min(n - 1, (a ?? 0) + 1));
            else if (e.key === 'Home') setActive(0);
            else if (e.key === 'End') setActive(n - 1);
            else return;
            e.preventDefault();
          }}
        />
      </svg>

      {shown && active !== null ? (
        <ChartTooltip
          x={xOf(active)}
          y={Math.min(yOf(shown.current), yOf(shown.previous))}
          width={width}
          title={shown.label}
          rows={[
            { value: shown.currentText, name: currentName, color: CURRENT_COLOR },
            { value: shown.previousText, name: previousName, color: PREVIOUS_COLOR },
          ]}
        />
      ) : null}

      <table className="sr-only">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{labelHeader}</th>
            <th scope="col">{currentName}</th>
            <th scope="col">{previousName}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.key}>
              <th scope="row">{p.label}</th>
              <td>{p.currentText}</td>
              <td>{p.previousText}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// From eatinsta-insights 830a345 (src/components/analytics/charts/bar-chart.tsx); keep in step.
'use client';

/**
 * A column chart, hand-drawn in SVG (M2a-R34), for one series: sales by hour,
 * busiest days.
 *
 * Marks (dataviz): one colour for every column (one series, nominal
 * categories: no legend, the card's title names it); columns at most 24px wide
 * with the band's leftover as air, a 4px rounded data end and a square
 * baseline; solid hairline gridlines in the border token; axis text in the
 * subtle ink. A column at zero draws nothing.
 *
 * Reading it: every column is a focus stop and a hover target the full height
 * of its band; either shows the tooltip (the value first, then the label). The
 * same values are in a table for screen readers. No innerHTML anywhere: every
 * label is a React text node.
 */

import * as React from 'react';
import { labelEvery, niceTicks } from './scale';
import { ChartTooltip } from './tooltip';
import { useWidth } from './use-width';

export interface BarDatum {
  key: string;
  /** The axis label ("5 AM", "Mon"). */
  label: string;
  value: number;
  /** The value as the reader sees it ("₹439.00"). */
  valueText: string;
  /** A second line for the tooltip and the table ("1 bill"). */
  detail?: string;
}

const HEIGHT = 200;
const M = { top: 12, right: 8, bottom: 26, left: 52 };
const BAR_MAX = 24;
const FILL = 'var(--primary)';
const FILL_ACTIVE = 'var(--primary-hover)';

/** A column with a 4px rounded top and a square base. */
function columnPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export function BarChart({
  caption,
  data,
  tick,
  unit = 100,
  labelHeader,
  valueHeader,
  detailHeader,
  labelPx = 40,
}: {
  /** What the chart shows; the table's caption and the chart's accessible name. */
  caption: string;
  data: BarDatum[];
  /** An axis tick's text (`rupeesCompact`). */
  tick: (value: number) => string;
  /** Ticks land on whole multiples of this (100: whole rupees). */
  unit?: number;
  labelHeader: string;
  valueHeader: string;
  detailHeader?: string;
  /** About how wide one axis label is, so labels are thinned only when they would touch. */
  labelPx?: number;
}) {
  const [box, width] = useWidth<HTMLDivElement>(640);
  const [active, setActive] = React.useState<number | null>(null);

  const ticks = niceTicks(Math.max(0, ...data.map((d) => d.value)), unit);
  const top = ticks[ticks.length - 1]!;
  const plotW = Math.max(0, width - M.left - M.right);
  const plotH = HEIGHT - M.top - M.bottom;
  const band = data.length > 0 ? plotW / data.length : plotW;
  const barW = Math.max(2, Math.min(BAR_MAX, band * 0.62));
  const yOf = (v: number) => M.top + plotH - (top > 0 ? (Math.max(0, v) / top) * plotH : 0);
  const every = labelEvery(data.length, plotW, labelPx);
  const shown = active !== null ? data[active] : undefined;

  return (
    <div ref={box} className="relative w-full">
      <svg
        role="group"
        aria-label={caption}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        width="100%"
        height={HEIGHT}
        className="block overflow-visible"
        onPointerLeave={() => setActive(null)}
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

        {data.map((d, i) => {
          const cx = M.left + band * i + band / 2;
          const y = yOf(d.value);
          const h = M.top + plotH - y;
          return (
            <g key={d.key}>
              {h > 0 ? (
                <path d={columnPath(cx - barW / 2, y, barW, h)} fill={i === active ? FILL_ACTIVE : FILL} />
              ) : null}
              {i % every === 0 ? (
                <text x={cx} y={HEIGHT - 8} textAnchor="middle" className="fill-fg-subtle text-[11px]">
                  {d.label}
                </text>
              ) : null}
              {/* The hit target: the whole band, top to baseline. */}
              <rect
                x={M.left + band * i}
                y={M.top}
                width={band}
                height={plotH}
                fill="transparent"
                tabIndex={0}
                role="img"
                aria-label={`${d.label}: ${d.valueText}${d.detail ? `, ${d.detail}` : ''}`}
                className="cursor-default outline-none focus-visible:stroke-[var(--ring)] focus-visible:[stroke-width:2]"
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              />
            </g>
          );
        })}
      </svg>

      {shown && active !== null ? (
        <ChartTooltip
          x={M.left + band * active + band / 2}
          y={yOf(shown.value)}
          width={width}
          title={shown.label}
          rows={[{ value: shown.valueText, name: shown.detail }]}
        />
      ) : null}

      <table className="sr-only">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{labelHeader}</th>
            <th scope="col">{valueHeader}</th>
            {detailHeader ? <th scope="col">{detailHeader}</th> : null}
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <th scope="row">{d.label}</th>
              <td>{d.valueText}</td>
              {detailHeader ? <td>{d.detail ?? ''}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

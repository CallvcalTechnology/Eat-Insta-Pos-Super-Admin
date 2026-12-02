'use client';

// The dashboard's cards (Callvcal's ChartCard, StatList and RankedBarList).

import * as React from 'react';
import Link from 'next/link';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { TONES, type Tone } from '@/components/frame/metric-card';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function PanelCard({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card data-section={title} className="p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[14px] font-extrabold tracking-tight text-fg">{title}</h2>
          {subtitle ? <p className="text-[11.5px] text-fg-muted">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

export interface StatRow {
  icon: LucideIcon;
  tone: Tone;
  label: string;
  sub?: string;
  value: string;
  /** Left out when this admin cannot open it. */
  href?: string;
}

/** Point-in-time figures that have no honest history: a list, not a chart. */
export function StatList({ title, subtitle, rows, empty }: { title: string; subtitle: string; rows: StatRow[]; empty: string }) {
  return (
    <Card data-section={title} className="p-4">
      <h2 className="text-[13.5px] font-extrabold tracking-tight text-fg">{title}</h2>
      <p className="mb-1 text-[11px] text-fg-muted">{subtitle}</p>
      {rows.length === 0 ? <p className="py-3 text-[12px] text-fg-subtle">{empty}</p> : null}
      <ul className="divide-y divide-border">
        {rows.map((r) => {
          const body = (
            <>
              <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-[8px]', TONES[r.tone])}>
                <r.icon size={14} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-medium text-fg group-hover:text-primary">{r.label}</span>
                {r.sub ? <span className="block truncate text-[10.5px] text-fg-subtle">{r.sub}</span> : null}
              </span>
              <span className="shrink-0 text-[13.5px] font-extrabold tracking-tight text-fg">{r.value}</span>
              {r.href ? <ChevronRight size={13} className="shrink-0 text-fg-subtle" /> : null}
            </>
          );
          return (
            <li key={r.label}>
              {r.href ? (
                <Link href={r.href} className="group flex items-center gap-2.5 py-2">
                  {body}
                </Link>
              ) : (
                <div className="flex items-center gap-2.5 py-2">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export interface RankRow {
  id: string;
  label: string;
  sub?: string;
  value: number;
  href?: string;
}

/** Ranked horizontal bars, one hue: each prints its own figure. */
export function RankedBars({ rows, format, empty }: { rows: RankRow[]; format: (v: number) => string; empty: string }) {
  if (rows.length === 0) return <p className="py-3 text-[12px] text-fg-subtle">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ol className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={r.id} className="flex items-center gap-3">
          <span className="tabular w-5 shrink-0 text-center text-[11px] font-bold text-fg-muted">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
              {r.href ? (
                <Link href={r.href} className="truncate font-bold text-fg hover:text-primary hover:underline">
                  {r.label}
                </Link>
              ) : (
                <span className="truncate font-bold text-fg">{r.label}</span>
              )}
              <span className="tabular shrink-0 font-extrabold text-fg">{format(r.value)}</span>
            </div>
            <div aria-hidden className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
              <div className="h-full rounded-full bg-primary" style={{ width: `${(Math.max(0, r.value) / max) * 100}%` }} />
            </div>
            {r.sub ? <p className="mt-0.5 truncate text-[10.5px] text-fg-subtle">{r.sub}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

'use client';

/**
 * The dashboard's row of KPI cards (Callvcal's KpiStrip and KpiCard): each has its last 15 days, and
 * choosing one plots it in the chart below. The row scrolls sideways rather than wrapping.
 */

import * as React from 'react';
import { ArrowDown, ArrowRight, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import { Sparkline } from '@/components/dashboard/sparkline';
import { TONES, type Tone } from '@/components/frame/metric-card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export interface KpiItem {
  key: string;
  icon: LucideIcon;
  tone: Tone;
  label: string;
  value: string;
  hint: string;
  info: string;
  delta: number | null;
  series: readonly number[];
}

const CARD = 'flex min-w-[212px] flex-1 snap-start flex-col rounded-[18px] border bg-surface p-4 text-left';

export function KpiStrip({ items, selected, onSelect }: { items: KpiItem[] | null; selected: string; onSelect: (key: string) => void }) {
  return (
    <div className="scroll-thin relative -mx-2 flex snap-x scroll-px-2 gap-3 overflow-x-auto px-2 pb-3 pt-1">
      {items
        ? items.map((k) => <KpiCard key={k.key} item={k} selected={k.key === selected} onSelect={() => onSelect(k.key)} />)
        : Array.from({ length: 5 }, (_, i) => (
            <div key={i} className={cn(CARD, 'gap-3 border-border')} aria-hidden>
              <Skeleton className="size-9" />
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-6 w-16" />
              <Skeleton className="h-9 w-full" />
            </div>
          ))}
    </div>
  );
}

function KpiCard({ item: k, selected, onSelect }: { item: KpiItem; selected: boolean; onSelect: () => void }) {
  const up = (k.delta ?? 0) >= 0;
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      title={k.info}
      className={cn(CARD, 'transition', selected ? 'border-primary shadow-[0_0_0_1px_var(--primary)]' : 'border-border hover:border-primary hover:shadow-elev-2')}
    >
      <span className={cn('flex size-9 items-center justify-center rounded-[10px]', TONES[k.tone])}>
        <k.icon size={17} />
      </span>
      <span className="mt-2.5 truncate text-[12px] font-medium text-fg-muted">{k.label}</span>
      <span className="mt-1 flex items-center gap-1.5">
        <span className="truncate text-[22px] font-extrabold leading-none tracking-tight text-fg">{k.value}</span>
        {k.delta !== null ? (
          <span
            className={cn(
              'flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
              up ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger',
            )}
          >
            {up ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
            <span className="sr-only">{up ? 'up' : 'down'} </span>
            {Math.abs(k.delta)}%
          </span>
        ) : null}
      </span>
      <span className="mt-1 truncate text-[11px] text-fg-subtle">{k.hint}</span>
      <span className={cn('mt-2.5 block', TONES[k.tone].split(' ')[1])}>
        <Sparkline data={k.series} />
      </span>
      <span className={cn('mt-2 flex items-center gap-1 text-[11.5px] font-semibold', selected ? 'text-fg-subtle' : 'text-primary')}>
        {selected ? 'Charted below' : 'Show in the chart'}
        {selected ? <ArrowDown size={11} /> : <ArrowRight size={11} />}
      </span>
    </button>
  );
}

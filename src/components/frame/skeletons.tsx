// Grey blocks in the shape of what is loading, in the frame's own sizes, so nothing moves when the data
// arrives: a table's rows, a record page's tab strip, its figure tiles and its cards of facts.

import { MetricBand } from '@/components/frame/metric-card';
import { Card, CardBody, CardToolbar } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { cn } from '@/lib/utils';

const bar = (seed: number) => ({ width: `${58 + ((seed * 23) % 34)}%` });

/** A table's shape: its columns' relative widths, and how tall its rows are (a name and two lines, unless said). */
export interface TableShape {
  cols: number[];
  rowHeight?: number;
}

export function SkeletonTable({ cols, rowHeight = 76, rows = 8, label = 'Loading…' }: TableShape & { rows?: number; label?: string }) {
  const total = cols.reduce((a, b) => a + b, 0);
  return (
    <div role="status" aria-label={label}>
      <Table>
        <THead>
          <tr>
            {cols.map((w, c) => (
              <TH key={c} style={{ width: `${(w / total) * 100}%` }}>
                {/* The header's own line height. */}
                <span className="flex h-[17px] items-center">
                  <Skeleton className="h-2.5 w-14" />
                </span>
              </TH>
            ))}
          </tr>
        </THead>
        <tbody>
          {Array.from({ length: rows }, (_, r) => (
            <TR key={r} style={{ height: rowHeight }}>
              {cols.map((_, c) => (
                <TD key={c}>
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5" style={bar(r * 7 + c * 5)} />
                    {c === 0 ? <Skeleton className="h-2" style={bar(r * 7 + 3)} /> : null}
                  </div>
                </TD>
              ))}
            </TR>
          ))}
        </tbody>
      </Table>
    </div>
  );
}

/** As tall as the tab strip (Tabs: h-11 and its border). */
export function SkeletonTabs() {
  return (
    <div className="shrink-0 border-b border-border bg-surface px-4" aria-hidden>
      <div className="-mb-px flex h-11 items-center gap-6 px-3">
        {[56, 52, 38, 88, 50].map((w, i) => (
          <Skeleton key={i} className="h-3" style={{ width: w }} />
        ))}
      </div>
    </div>
  );
}

/** The figure tiles, as MetricCard draws them. */
export function SkeletonMetrics({ count = 4 }: { count?: 3 | 4 }) {
  return (
    <MetricBand columns={count}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-[14px] border border-border bg-surface px-3.5 py-2.5">
          <Skeleton className="size-10 shrink-0 rounded-[10px]" />
          <div className="min-w-0 flex-1">
            {/* 19px, then a 4px gap and an 18px line, then 13.75px: MetricCard's own lines. */}
            <Skeleton className="h-[19px] w-16" />
            <span className="mt-1 flex h-[18px] items-center">
              <Skeleton className="h-3 w-24 max-w-full" />
            </span>
            <span className="flex h-[13.75px] items-center">
              <Skeleton className="h-2.5 w-20 max-w-full" />
            </span>
          </div>
        </div>
      ))}
    </MetricBand>
  );
}

/** A titled card of label and value rows, as SectionCard and Facts draw them. `action`: the size of the buttons in its title row. `lastButton`: its last value is a small button, which is taller than text. */
export function SkeletonFacts({ rows, action, lastButton }: { rows: number; action?: 'sm' | 'md'; lastButton?: boolean }) {
  return (
    <Card className="overflow-hidden">
      <CardToolbar>
        <Skeleton className="h-[21px] w-32" />
        {action ? <Skeleton className={cn('ml-auto w-28 rounded-[10px]', action === 'sm' ? 'h-8' : 'h-9')} /> : null}
      </CardToolbar>
      <CardBody>
        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-[13rem_1fr]">
          {Array.from({ length: rows }, (_, i) => [
            <Skeleton key={`l${i}`} className="h-5 w-28" />,
            <Skeleton key={`v${i}`} className={lastButton && i === rows - 1 ? 'h-8 rounded-[10px]' : 'h-5'} style={{ width: `${22 + ((i * 17) % 30)}%` }} />,
          ])}
        </div>
      </CardBody>
    </Card>
  );
}

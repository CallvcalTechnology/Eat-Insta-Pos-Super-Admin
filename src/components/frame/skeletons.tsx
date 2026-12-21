// Grey blocks in the shape of what is loading, in the frame's own sizes, so nothing moves when the data
// arrives: a table's rows, a record page's tab strip, its figure tiles and its cards of facts.

import { MetricBand } from '@/components/frame/metric-card';
import { Card, CardBody, CardToolbar } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';

const bar = (seed: number) => ({ width: `${58 + ((seed * 23) % 34)}%` });

/** A table of grey rows, each as tall as a row with a name and two lines under it. */
export function SkeletonTable({ cols, rows = 8, lines = 3, label = 'Loading…' }: { cols: number[]; rows?: number; lines?: 1 | 2 | 3; label?: string }) {
  const total = cols.reduce((a, b) => a + b, 0);
  return (
    <div role="status" aria-label={label}>
      <Table>
        <THead>
          <tr>
            {cols.map((w, c) => (
              <TH key={c} style={{ width: `${(w / total) * 100}%` }}>
                <Skeleton className="h-2.5 w-14" />
              </TH>
            ))}
          </tr>
        </THead>
        <tbody>
          {Array.from({ length: rows }, (_, r) => (
            <TR key={r}>
              {cols.map((_, c) => (
                <TD key={c}>
                  <div className="space-y-1.5 py-0.5">
                    {Array.from({ length: c === 0 ? lines : 1 }, (_, l) => (
                      <Skeleton key={l} className={l === 0 ? 'h-3.5' : 'h-2'} style={bar(r * 7 + c * 5 + l * 3)} />
                    ))}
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
            <Skeleton className="h-[19px] w-16" />
            <Skeleton className="mt-1 h-[14px] w-24 max-w-full" />
            <Skeleton className="mt-1 h-[10px] w-20 max-w-full" />
          </div>
        </div>
      ))}
    </MetricBand>
  );
}

/** A titled card of label and value rows, as SectionCard and Facts draw them. */
export function SkeletonFacts({ rows }: { rows: number }) {
  return (
    <Card className="overflow-hidden">
      <CardToolbar>
        <Skeleton className="h-[21px] w-32" />
      </CardToolbar>
      <CardBody>
        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-[13rem_1fr]">
          {Array.from({ length: rows }, (_, i) => [
            <Skeleton key={`l${i}`} className="h-5 w-28" />,
            <Skeleton key={`v${i}`} className="h-5" style={{ width: `${22 + ((i * 17) % 30)}%` }} />,
          ])}
        </div>
      </CardBody>
    </Card>
  );
}

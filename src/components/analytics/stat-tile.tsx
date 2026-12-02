// From eatinsta-insights 830a345 (src/components/analytics/stat-tile.tsx); keep in step.
/**
 * StatTile: the one figure tile, used by every page in both sites (M2a-R36).
 *
 * The card is pos-business's Card (the same background, border and radius as
 * every other card). Inside: the label (sentence case), the value (proportional
 * figures, semibold), the change against the previous period, and a hint.
 *
 * The change reads "▲ 12.4% vs previous", "▼ 3.1% vs previous", "0.0% vs
 * previous", or "New" when the previous period had none. Its colour says
 * whether the move is good (success) or bad (danger) for this figure
 * (`upIsGood`); the arrow carries the direction without the colour.
 */

import * as React from 'react';
import { Card } from '@/components/ui/card';
import { tenthsText } from '@/lib/analytics/format';
import { cn } from '@/lib/utils';

export function StatTile({
  label,
  value,
  change,
  hint,
  upIsGood = true,
}: {
  label: string;
  value: string;
  /** Tenths of a percent (`changeOf`), null for "New", undefined for no comparison. */
  change?: number | null;
  hint?: string;
  upIsGood?: boolean;
}) {
  let changeLine: React.ReactNode = null;
  if (change === null) {
    changeLine = <span className="text-fg-muted">New</span>;
  } else if (change !== undefined) {
    const up = change > 0;
    const down = change < 0;
    const good = (up && upIsGood) || (down && !upIsGood);
    const bad = (up && !upIsGood) || (down && upIsGood);
    changeLine = (
      <span className={cn(good && 'text-success', bad && 'text-danger', !good && !bad && 'text-fg-muted')}>
        {up ? <span aria-hidden>▲ </span> : down ? <span aria-hidden>▼ </span> : null}
        <span className="sr-only">{up ? 'Up ' : down ? 'Down ' : ''}</span>
        {tenthsText(change)} vs previous
      </span>
    );
  }

  return (
    <Card data-tile={label} className="min-w-0">
      <div className="p-4">
        <p className="truncate text-xs font-medium text-fg-muted">{label}</p>
        <p className="mt-1.5 truncate text-2xl font-semibold tracking-tight text-fg">{value}</p>
        {changeLine ? <p className="mt-1 text-xs font-medium">{changeLine}</p> : null}
        {hint ? <p className="mt-0.5 truncate text-xs text-fg-subtle">{hint}</p> : null}
      </div>
    </Card>
  );
}

const ROW_COLUMNS = {
  3: 'grid gap-4 sm:grid-cols-3',
  4: 'grid gap-4 sm:grid-cols-2 xl:grid-cols-4',
  5: 'grid gap-4 sm:grid-cols-2 xl:grid-cols-5',
} as const;

/** The tiles' row: one column on a phone, then as many as there are tiles (up to five) on a laptop. */
export function StatRow({ columns = 4, children }: { columns?: 3 | 4 | 5; children: React.ReactNode }) {
  return <div className={ROW_COLUMNS[columns]}>{children}</div>;
}

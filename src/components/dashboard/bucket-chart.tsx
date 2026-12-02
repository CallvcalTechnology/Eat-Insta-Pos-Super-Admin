'use client';

// The dashboard's column chart: Insights' BarChart over 15 time buckets. Every column is that
// bucket's own figure, never a running total.

import { BarChart } from '@/components/analytics/charts/bar-chart';
import { rupees, rupeesCompact } from '@/lib/analytics/format';
import type { Granularity, SeriesPoint } from '@/lib/api/types';
import { bucketLabel, formatCount } from '@/lib/format';

export function BucketChart({ caption, points, granularity, money = false }: { caption: string; points: readonly SeriesPoint[]; granularity: Granularity; money?: boolean }) {
  const text = money ? rupees : formatCount;
  return (
    <BarChart
      caption={caption}
      data={points.map((p) => ({ key: String(p.from), label: bucketLabel(p.from, granularity), value: p.value, valueText: text(p.value) }))}
      tick={money ? rupeesCompact : formatCount}
      unit={money ? 100 : 1}
      labelHeader={granularity === 'daily' ? 'Day' : granularity === 'weekly' ? 'Week from' : 'Month'}
      valueHeader={caption}
      labelPx={48}
    />
  );
}

export const GRANULARITY_OPTIONS = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];
export const RANGE_LABEL: Record<Granularity, string> = {
  daily: 'Per day · last 15 days',
  weekly: 'Per week · last 15 weeks',
  monthly: 'Per month · last 15 months',
};

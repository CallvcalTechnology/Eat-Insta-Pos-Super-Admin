'use client';

// Overview: the dashboard (Callvcal's PlatformOverview). Every figure is asked of the server when the
// page is opened or refreshed; nothing here is sampled, and nothing polls.

import * as React from 'react';
import {
  Ban,
  Building2,
  IndianRupee,
  PauseCircle,
  Radio,
  Receipt,
  RefreshCw,
  Scale,
  Smartphone,
  UserCog,
  Users,
  UserX,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { BucketChart, GRANULARITY_OPTIONS, RANGE_LABEL } from '@/components/dashboard/bucket-chart';
import { KpiStrip, type KpiItem } from '@/components/dashboard/kpi-strip';
import { PanelCard, RankedBars, StatList, type StatRow } from '@/components/dashboard/panels';
import { ShareRing } from '@/components/dashboard/share-ring';
import type { Tone } from '@/components/frame/metric-card';
import { PageShell } from '@/components/shell/page-shell';
import { useShell } from '@/components/shell/shell-context';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { plural, rupeesCompact, rupeesWhole } from '@/lib/analytics/format';
import type { AdminCapability, Granularity, Metric, OverviewStats } from '@/lib/api/types';
import { businessName } from '@/lib/business';
import { describeError } from '@/lib/describe-error';
import { formatCount } from '@/lib/format';
import { useBreakdown, useOverview, useSeries } from '@/lib/hooks/business-management';
import { cn } from '@/lib/utils';

interface KpiDef {
  key: Metric;
  icon: LucideIcon;
  tone: Tone;
  label: string;
  /** What one column of the chart means. */
  seriesLabel: string;
  info: string;
  money?: boolean;
  windowed?: boolean;
}

const KPIS: KpiDef[] = [
  { key: 'businesses', icon: Building2, tone: 'primary', label: 'All businesses', seriesLabel: 'New businesses', info: 'Every business, made in the app or on the web, by the day it was first seen. Closed ones are left out.' },
  { key: 'users', icon: Users, tone: 'info', label: 'All users', seriesLabel: 'New users', info: 'Every account. Deleted ones are left out.' },
  { key: 'bills', icon: Receipt, tone: 'warning', label: 'Bills', seriesLabel: 'Bills', info: 'Bills made on the web and bills sent by the app. Cancelled ones are left out.', windowed: true },
  { key: 'sales', icon: IndianRupee, tone: 'success', label: 'Net sales', seriesLabel: 'Net sales', info: 'Billed less refunds, across every business.', money: true, windowed: true },
  { key: 'staff', icon: UserCog, tone: 'neutral', label: 'Staff & owners', seriesLabel: 'New staff & owners', info: 'People with an active role in a workspace on the web.' },
];

function kpiItems(stats: OverviewStats): KpiItem[] {
  return KPIS.map((d) => {
    const k = stats.kpis[d.key];
    return {
      ...d,
      label: d.windowed ? `${d.label} (${stats.days}d)` : d.label,
      value: d.money ? rupeesCompact(k.value) : formatCount(k.value),
      hint: k.added === null ? `Last ${stats.days} days` : `+${formatCount(k.added)} in ${stats.days}d`,
      delta: k.delta,
      series: k.series,
    };
  });
}

export default function OverviewPage() {
  const qc = useQueryClient();
  const permissions = useShell()?.me.permissions ?? [];
  const may = (c: AdminCapability) => permissions.includes(c);
  const stats = useOverview();
  const breakdown = useBreakdown();
  const [metric, setMetric] = React.useState<Metric>('businesses');
  const [granularity, setGranularity] = React.useState<Granularity>('daily');
  const [rankBy, setRankBy] = React.useState<'bills' | 'netMinor'>('bills');
  const series = useSeries(metric, granularity);

  const def = KPIS.find((k) => k.key === metric)!;
  const s = stats.data;
  const b = breakdown.data;

  const rightNow: StatRow[] = s
    ? [
        { icon: Radio, tone: 'success', label: 'Businesses online', sub: 'Of those sending sales: a sale in the last 15 minutes', value: `${formatCount(s.now.businessesOnline)} / ${formatCount(s.now.businessesSelling)}`, href: may('businesses') ? '/live' : undefined },
        { icon: Receipt, tone: 'warning', label: 'Bills today', value: formatCount(s.now.billsToday), href: may('businesses') ? '/live' : undefined },
        { icon: IndianRupee, tone: 'success', label: 'Net sales today', value: rupeesWhole(s.now.netTodayMinor), href: may('analytics') ? '/analytics' : undefined },
        { icon: Smartphone, tone: 'info', label: 'Phones checked in today', value: formatCount(s.now.phonesToday), href: may('businesses') ? '/active-businesses' : undefined },
        { icon: Users, tone: 'neutral', label: 'Signed-in sessions', sub: 'Web, Insights and this console', value: formatCount(s.now.sessions) },
      ]
    : [];
  const attention: StatRow[] = s
    ? (
        [
          { n: s.attention.mismatchedBusinesses, icon: Scale, tone: 'danger', label: 'Businesses whose figures differ', sub: 'The phone and the server disagree', href: may('businesses') ? '/businesses' : undefined },
          { n: s.attention.silentBusinesses, icon: WifiOff, tone: 'warning', label: 'Silent businesses', sub: 'Phones sent nothing for two days', href: may('businesses') ? '/live' : undefined },
          { n: s.attention.stoppedBusinesses, icon: PauseCircle, tone: 'warning', label: 'Businesses that stopped sending sales', href: may('businesses') ? '/live' : undefined },
          { n: s.attention.suspendedBusinesses, icon: Ban, tone: 'neutral', label: 'Suspended businesses', href: may('businesses') ? '/businesses' : undefined },
          { n: s.attention.blockedUsers, icon: UserX, tone: 'neutral', label: 'Blocked users', href: may('users') ? '/blocked-users' : undefined },
        ] satisfies Array<Omit<StatRow, 'value'> & { n: number }>
      )
        .filter((r) => r.n > 0)
        .map(({ n, ...r }) => ({ ...r, value: formatCount(n) }))
    : [];

  return (
    <PageShell title="Dashboard Overview" subtitle="What is happening across Eatinsta today">
      {stats.isError ? (
        <Card>
          <ErrorState description={describeError(stats.error)} onRetry={() => void stats.refetch()} />
        </Card>
      ) : (
        <div className="space-y-4">
          <KpiStrip items={s ? kpiItems(s) : null} selected={metric} onSelect={(k) => setMetric(k as Metric)} />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.55fr_1fr]">
            <div className="grid min-w-0 content-start gap-4">
              <PanelCard
                title={def.seriesLabel}
                subtitle={RANGE_LABEL[granularity]}
                action={
                  <div className="flex items-center gap-2">
                    <div className="w-[116px]">
                      <Select
                        size="sm"
                        aria-label="Chart resolution"
                        value={granularity}
                        onValueChange={(v) => setGranularity(v as Granularity)}
                        options={GRANULARITY_OPTIONS}
                      />
                    </div>
                    <Button size="icon" aria-label="Refresh" onClick={() => void qc.invalidateQueries({ queryKey: ['overview'] })}>
                      <RefreshCw />
                    </Button>
                  </div>
                }
              >
                {series.isError ? (
                  <ErrorState description={describeError(series.error)} onRetry={() => void series.refetch()} />
                ) : !series.data ? (
                  <LoadingState label="Loading the chart…" />
                ) : (
                  <div className={cn('transition-opacity', series.isPlaceholderData && 'opacity-50')}>
                    <BucketChart caption={def.seriesLabel} points={series.data.points} granularity={series.data.granularity} money={series.data.metric === 'sales'} />
                  </div>
                )}
              </PanelCard>
              <PanelCard
                title="Top businesses"
                subtitle="Last 30 days"
                action={
                  <div className="w-[132px]">
                    <Select
                      size="sm"
                      aria-label="Rank businesses"
                      value={rankBy}
                      onValueChange={(v) => setRankBy(v as 'bills' | 'netMinor')}
                      options={[
                        { value: 'bills', label: 'By bills' },
                        { value: 'netMinor', label: 'By net sales' },
                      ]}
                    />
                  </div>
                }
              >
                {breakdown.isError ? (
                  <ErrorState description={describeError(breakdown.error)} onRetry={() => void breakdown.refetch()} />
                ) : !b ? (
                  <LoadingState label="Loading businesses…" />
                ) : (
                  <RankedBars
                    rows={[...b.topBusinesses]
                      .sort((x, y) => y[rankBy] - x[rankBy])
                      .slice(0, 6)
                      .map((t) => ({
                        id: t.id,
                        label: businessName(t),
                        value: t[rankBy],
                        sub: rankBy === 'bills' ? rupeesWhole(t.netMinor) : plural(t.bills, 'bill', 'bills'),
                        href: may('businesses') ? `/businesses/${t.id}` : undefined,
                      }))}
                    format={rankBy === 'bills' ? formatCount : rupeesWhole}
                    empty="No bills in the last 30 days."
                  />
                )}
              </PanelCard>
            </div>
            <div className="grid content-start gap-4">
              <StatList title="Right now" subtitle="Live platform state" rows={rightNow} empty={s ? 'Nothing live yet.' : 'Loading…'} />
              <StatList title="Needs your attention" subtitle="Worth a look or a call" rows={attention} empty={s ? 'All clear.' : 'Loading…'} />
            </div>
          </div>
          {b ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <PanelCard title="Businesses by status" subtitle="Closed ones left out">
                <ShareRing caption="Businesses by status" data={b.businessesByStatus} format={formatCount} empty="No businesses yet." />
              </PanelCard>
              <PanelCard title="Businesses by type" subtitle="Suspended ones left out">
                <ShareRing caption="Businesses by type" data={b.businessesByCategory} format={formatCount} empty="No businesses yet." />
              </PanelCard>
              <PanelCard title="Businesses by state" subtitle="By the address they gave">
                <ShareRing caption="Businesses by state" data={b.businessesByState} format={formatCount} empty="No addresses yet." />
              </PanelCard>
              <PanelCard title="Users by sign-in" subtitle="One person may have several">
                <ShareRing caption="Users by sign-in" data={b.usersBySignIn} format={formatCount} empty="No users yet." />
              </PanelCard>
            </div>
          ) : null}
        </div>
      )}
    </PageShell>
  );
}

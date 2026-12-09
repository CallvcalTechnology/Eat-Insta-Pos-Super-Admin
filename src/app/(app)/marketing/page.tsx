'use client';

// Influencer marketing → Overview: the programme at a glance, in the dashboard's frame. Every figure
// is counted by the server for the chosen period; balances are as of now.

import * as React from 'react';
import { Handshake, IndianRupee, MousePointerClick, PauseCircle, ShoppingBag, Wallet, Hourglass, CheckCircle2 } from 'lucide-react';
import { BarChart } from '@/components/analytics/charts/bar-chart';
import { PanelCard, RankedBars, StatList, type StatRow } from '@/components/dashboard/panels';
import { PageBar } from '@/components/frame/filter-bar';
import { MetricBand, MetricCard } from '@/components/frame/metric-card';
import { PageShell } from '@/components/shell/page-shell';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { plural, rupees, rupeesCompact } from '@/lib/analytics/format';
import type { MarketingOverview, MarketingPeriod } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { bucketLabel, formatCount } from '@/lib/format';
import { useMarketingOverview } from '@/lib/hooks/marketing';
import { stageLabel } from '@/lib/marketing';
import { cn } from '@/lib/utils';

const PERIODS: ReadonlyArray<{ value: MarketingPeriod; label: string }> = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'all', label: 'All time' },
];
type SeriesKey = 'clicks' | 'sales' | 'revenueMinor';
const SERIES: ReadonlyArray<{ value: SeriesKey; label: string }> = [
  { value: 'clicks', label: 'Link clicks' },
  { value: 'sales', label: 'Sales' },
  { value: 'revenueMinor', label: 'Revenue' },
];

export default function MarketingOverviewPage() {
  const [period, setPeriod] = React.useState<MarketingPeriod>('30d');
  const [series, setSeries] = React.useState<SeriesKey>('clicks');
  const query = useMarketingOverview(period);
  const d = query.data;
  const periodText = PERIODS.find((p) => p.value === period)!.label.toLowerCase();

  return (
    <PageShell
      title="Influencer marketing"
      subtitle="How the influencer programme is doing"
      bar={
        <PageBar>
          <p className="text-[12.5px] text-fg-muted">Sales count purchases made with an influencer&apos;s code; refunds are left out.</p>
          <div className="w-44">
            <Select size="sm" aria-label="Period" value={period} onValueChange={(v) => setPeriod(v as MarketingPeriod)} options={PERIODS} />
          </div>
        </PageBar>
      }
    >
      {query.isError ? (
        <Card>
          <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
        </Card>
      ) : !d ? (
        <Card>
          <LoadingState label="Loading the programme…" />
        </Card>
      ) : (
        <div className={cn('space-y-4 transition-opacity', query.isPlaceholderData && 'opacity-60')}>
          <MetricBand columns={5}>
            <MetricCard icon={MousePointerClick} tone="info" label="Link clicks" value={formatCount(d.figures.clicks)} hint={periodText} />
            <MetricCard
              icon={ShoppingBag}
              tone="primary"
              label="Sales with codes"
              value={formatCount(d.figures.sales)}
              hint={d.figures.conversionPercent === null ? 'No clicks yet' : `${d.figures.conversionPercent}% of clicks`}
            />
            <MetricCard icon={IndianRupee} tone="success" label="Revenue" value={rupeesCompact(d.figures.revenueMinor)} hint={`${rupeesCompact(d.figures.discountMinor)} given as discount`} />
            <MetricCard icon={Wallet} tone="warning" label="Commission earned" value={rupeesCompact(d.figures.commissionMinor)} hint={periodText} />
            <MetricCard icon={Handshake} tone="neutral" label="Partners" value={formatCount(d.figures.partners)} hint={`of ${formatCount(d.figures.influencers)} influencers`} />
          </MetricBand>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.55fr_1fr]">
            <div className="grid min-w-0 content-start gap-4">
              <PanelCard
                title={`${SERIES.find((s) => s.value === series)!.label} per day`}
                subtitle={period === 'all' ? 'Last 90 days' : PERIODS.find((p) => p.value === period)!.label}
                action={
                  <div className="w-[132px]">
                    <Select size="sm" aria-label="Chart" value={series} onValueChange={(v) => setSeries(v as SeriesKey)} options={SERIES} />
                  </div>
                }
              >
                <BarChart
                  caption={SERIES.find((s) => s.value === series)!.label}
                  data={d.series.map((p) => {
                    const value = p[series];
                    return {
                      key: p.day,
                      label: bucketLabel(Number(p.day.replaceAll('-', '')), 'daily'),
                      value,
                      valueText: series === 'revenueMinor' ? rupees(value) : formatCount(value),
                    };
                  })}
                  tick={series === 'revenueMinor' ? rupeesCompact : formatCount}
                  unit={series === 'revenueMinor' ? 100 : 1}
                  labelHeader="Day"
                  valueHeader={SERIES.find((s) => s.value === series)!.label}
                  labelPx={48}
                />
              </PanelCard>
              <PanelCard title="Top influencers" subtitle={`By revenue, ${periodText}`}>
                <RankedBars
                  rows={d.top.map((t) => ({
                    id: t.id,
                    label: t.name,
                    value: t.revenueMinor,
                    sub: `${plural(t.sales, 'sale', 'sales')} · ${rupees(t.commissionMinor)} commission · ${plural(t.clicks, 'click', 'clicks')}`,
                    href: `/influencers/${t.id}`,
                  }))}
                  format={rupeesCompact}
                  empty="No sales with codes yet in this period."
                />
              </PanelCard>
            </div>
            <div className="grid content-start gap-4">
              <PanelCard title="Pipeline" subtitle="Influencers who reached each stage">
                <Funnel overview={d} />
              </PanelCard>
              <StatList title="Commission" subtitle="As of now" rows={balances(d)} empty="No commission yet." />
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}

function balances(d: MarketingOverview): StatRow[] {
  return [
    { icon: Hourglass, tone: 'neutral', label: 'On hold', sub: 'Waiting out the refund window', value: rupees(d.balances.onHoldMinor), href: '/affiliate-sales' },
    { icon: Wallet, tone: 'warning', label: 'Payable now', sub: 'Ready for a payout', value: rupees(d.balances.payableMinor), href: '/payouts' },
    { icon: CheckCircle2, tone: 'success', label: 'Paid out', value: rupees(d.balances.paidMinor), href: '/payouts' },
  ];
}

/** One bar per stage, each as a share of everyone researched. */
function Funnel({ overview: d }: { overview: MarketingOverview }) {
  const top = Math.max(d.funnel[0]?.count ?? 0, 1);
  return (
    <div className="space-y-2.5">
      <ol className="space-y-2">
        {d.funnel.map((f) => (
          <li key={f.stage}>
            <div className="flex items-baseline justify-between text-[12.5px]">
              <span className="font-semibold text-fg">{f.stage === 'RESEARCHING' ? 'Researched' : stageLabel(f.stage)}</span>
              <span className="tabular font-extrabold text-fg">{formatCount(f.count)}</span>
            </div>
            <div aria-hidden className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
              <div className="h-full rounded-full bg-primary" style={{ width: `${(f.count / top) * 100}%` }} />
            </div>
          </li>
        ))}
      </ol>
      {d.stageCounts.PAUSED + d.stageCounts.DECLINED > 0 ? (
        <p className="flex items-center gap-1.5 text-[11.5px] text-fg-muted">
          <PauseCircle size={12} /> {formatCount(d.stageCounts.PAUSED)} paused · {formatCount(d.stageCounts.DECLINED)} declined
        </p>
      ) : null}
    </div>
  );
}

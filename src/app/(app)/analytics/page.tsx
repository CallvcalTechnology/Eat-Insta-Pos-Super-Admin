'use client';

// Sales & Analytics: sales across every store, and how Eatinsta grows (Callvcal's
// PlatformAnalyticsView). Businesses and users are two small charts side by side, never two scales
// on one.

import * as React from 'react';
import { IndianRupee, Receipt, Scale, Building2 } from 'lucide-react';
import { BucketChart, GRANULARITY_OPTIONS, RANGE_LABEL } from '@/components/dashboard/bucket-chart';
import { PanelCard, RankedBars } from '@/components/dashboard/panels';
import { ShareRing } from '@/components/dashboard/share-ring';
import { MetricBand, MetricCard } from '@/components/frame/metric-card';
import { PageShell } from '@/components/shell/page-shell';
import { useShell } from '@/components/shell/shell-context';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { plural, rupeesCompact, rupeesWhole } from '@/lib/analytics/format';
import type { Granularity } from '@/lib/api/types';
import { businessName } from '@/lib/business';
import { describeError } from '@/lib/describe-error';
import { displayText, formatCount } from '@/lib/format';
import { useAnalytics } from '@/lib/hooks/business-management';
import { cn } from '@/lib/utils';

export default function AnalyticsPage() {
  const [granularity, setGranularity] = React.useState<Granularity>('daily');
  const query = useAnalytics(granularity);
  const mayOpen = useShell()?.me.permissions.includes('businesses') ?? false;
  const d = query.data;
  return (
    <PageShell title="Sales & Analytics" subtitle="Sales across every business, and how Eatinsta grows">
      {query.isLoading ? (
        <Card>
          <LoadingState label="Loading analytics…" />
        </Card>
      ) : query.isError || !d ? (
        <Card>
          <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
        </Card>
      ) : (
        <div className="space-y-4">
          <MetricBand>
            <MetricCard icon={IndianRupee} tone="success" label="Net sales, 30 days" value={rupeesCompact(d.last30.netMinor)} hint="Billed less refunds" />
            <MetricCard icon={Receipt} tone="warning" label="Bills, 30 days" value={formatCount(d.last30.bills)} />
            <MetricCard icon={Scale} tone="info" label="Average bill" value={rupeesWhole(d.last30.averageBillMinor)} hint="Net sales per bill" />
            <MetricCard icon={Building2} label="Businesses selling" value={`${formatCount(d.last30.businessesSelling)} / ${formatCount(d.last30.businesses)}`} hint="Made a bill in 30 days" />
          </MetricBand>
          <div className="flex items-center justify-end gap-2">
            <span className="text-[12px] text-fg-muted">Show</span>
            <div className="w-[116px]">
              <Select size="sm" aria-label="Chart resolution" value={granularity} onValueChange={(v) => setGranularity(v as Granularity)} options={GRANULARITY_OPTIONS} />
            </div>
          </div>
          <div className={cn('grid grid-cols-1 gap-4 transition-opacity lg:grid-cols-2', query.isPlaceholderData && 'opacity-50')}>
            <PanelCard title="Net sales" subtitle={RANGE_LABEL[granularity]}>
              <BucketChart caption="Net sales" points={d.sales} granularity={granularity} money />
            </PanelCard>
            <PanelCard title="Bills" subtitle={RANGE_LABEL[granularity]}>
              <BucketChart caption="Bills" points={d.bills} granularity={granularity} />
            </PanelCard>
            <PanelCard title="New businesses" subtitle={RANGE_LABEL.monthly}>
              <BucketChart caption="New businesses" points={d.growth.map((g) => ({ ...g, value: g.businesses }))} granularity="monthly" />
            </PanelCard>
            <PanelCard title="New users" subtitle={RANGE_LABEL.monthly}>
              <BucketChart caption="New users" points={d.growth.map((g) => ({ ...g, value: g.users }))} granularity="monthly" />
            </PanelCard>
            <PanelCard title="Sales by business type" subtitle="Net, last 30 days">
              <ShareRing caption="Sales by business type" data={d.salesByCategory} format={rupeesCompact} empty="No sales in the last 30 days." />
            </PanelCard>
            <PanelCard title="Top businesses" subtitle="Net sales, last 30 days">
              <RankedBars
                rows={[...d.topBusinesses]
                  .sort((a, b) => b.netMinor - a.netMinor)
                  .slice(0, 6)
                  .map((t) => ({
                    id: t.id,
                    label: businessName(t),
                    value: t.netMinor,
                    sub: [plural(t.bills, 'bill', 'bills'), t.owner ? displayText(t.owner) : null].filter(Boolean).join(' · '),
                    href: mayOpen ? `/businesses/${t.id}` : undefined,
                  }))}
                format={rupeesWhole}
                empty="No bills in the last 30 days."
              />
            </PanelCard>
          </div>
        </div>
      )}
    </PageShell>
  );
}

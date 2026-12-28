'use client';

// AI assistant → AI usage (owner, 2026-12-18: "on admin panel we need to see AI usage"): questions
// asked, what they cost, which models answered, who asks most, and calls that failed. Cost comes in
// millionths of a dollar and is shown in ₹ at the rate set on AI providers & limits.

import * as React from 'react';
import { AlertTriangle, Coins, Cpu, MessageSquareText, Package, Shirt, Users, Wallet } from 'lucide-react';
import { BarChart } from '@/components/analytics/charts/bar-chart';
import { PanelCard, RankedBars } from '@/components/dashboard/panels';
import { PageBar } from '@/components/frame/filter-bar';
import { MetricBand, MetricCard } from '@/components/frame/metric-card';
import { PageShell } from '@/components/shell/page-shell';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { rupees, rupeesCompact } from '@/lib/analytics/format';
import type { AiUsageReport } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { bucketLabel, formatCount, formatDateTime } from '@/lib/format';
import { istRange, paiseOf } from '@/lib/ai';
import { useAiUsage } from '@/lib/hooks/ai';
import { cn } from '@/lib/utils';

const PERIODS = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: '365', label: 'Last 12 months' },
];
type SeriesKey = 'questions' | 'cost';
const SERIES: ReadonlyArray<{ value: SeriesKey; label: string }> = [
  { value: 'questions', label: 'Questions' },
  { value: 'cost', label: 'Cost' },
];

const dollars = (microUsd: number) => `$${(microUsd / 1_000_000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const tokens = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `${(n / 1_000).toFixed(1)}k` : String(n));

export default function AiUsagePage() {
  const [days, setDays] = React.useState('30');
  const [series, setSeries] = React.useState<SeriesKey>('questions');
  const range = React.useMemo(() => istRange(Number(days)), [days]);
  const query = useAiUsage(range);
  const d = query.data;
  const periodText = PERIODS.find((p) => p.value === days)!.label.toLowerCase();

  return (
    <PageShell
      title="AI usage"
      subtitle="Questions asked in the app's AI assistant and what they cost"
      bar={
        <PageBar>
          <p className="text-[12.5px] text-fg-muted">Days are India time. Cost is at list price, in ₹ at the rate set on AI providers &amp; limits.</p>
          <div className="w-44">
            <Select size="sm" aria-label="Period" value={days} onValueChange={setDays} options={PERIODS} />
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
          <LoadingState label="Loading AI usage…" />
        </Card>
      ) : (
        <UsageBody d={d} series={series} setSeries={setSeries} periodText={periodText} dim={query.isPlaceholderData} />
      )}
    </PageShell>
  );
}

function UsageBody({
  d,
  series,
  setSeries,
  periodText,
  dim,
}: {
  d: AiUsageReport;
  series: SeriesKey;
  setSeries: (s: SeriesKey) => void;
  periodText: string;
  dim: boolean;
}) {
  const inr = (micro: number) => paiseOf(micro, d.usdInrPaise);
  const t = d.totals;
  const perQuestion = t.questions > 0 ? Math.round(t.costMicroUsd / t.questions) : 0;
  const cacheShare = t.inputTokens + t.cacheReadTokens > 0 ? Math.round((t.cacheReadTokens / (t.inputTokens + t.cacheReadTokens + t.cacheWriteTokens)) * 100) : 0;

  return (
    <div className={cn('space-y-4 transition-opacity', dim && 'opacity-60')}>
      <MetricBand columns={5}>
        <MetricCard icon={MessageSquareText} tone="primary" label="Questions" value={formatCount(t.questions)} hint={`${formatCount(t.calls)} model calls`} />
        <MetricCard icon={Users} tone="info" label="Accounts asking" value={formatCount(t.accounts)} hint={periodText} />
        <MetricCard icon={Coins} tone="warning" label="Cost" value={rupeesCompact(inr(t.costMicroUsd))} hint={`${dollars(t.costMicroUsd)} · ${rupees(inr(perQuestion))} per question`} />
        <MetricCard icon={Cpu} tone="neutral" label="Tokens" value={tokens(t.inputTokens + t.cacheReadTokens + t.cacheWriteTokens + t.outputTokens)} hint={`${tokens(t.outputTokens)} written · ${cacheShare}% from cache`} />
        <MetricCard
          icon={AlertTriangle}
          tone={t.failedCalls > 0 ? 'danger' : 'success'}
          label="Failed calls"
          value={formatCount(t.failedCalls)}
          hint={`${formatCount(t.refusedCalls)} declined by the model`}
        />
      </MetricBand>
      {d.packs && (d.packs.sold > 0 || d.packs.questionsUsed > 0) ? (
        <p className="flex items-center gap-2 rounded-lg bg-surface-sunken px-3 py-2 text-[12.5px] text-fg-muted">
          <Package size={14} />
          Question packs: {formatCount(d.packs.sold)} sold for {rupees(d.packs.revenueMinor)} ({formatCount(d.packs.questionsSold)} questions);{' '}
          {formatCount(d.packs.questionsUsed)} questions asked from packs.
        </p>
      ) : null}
      {d.outfits && (d.outfits.photos > 0 || d.outfits.learningCalls > 0) ? (
        <p className="flex items-center gap-2 rounded-lg bg-surface-sunken px-3 py-2 text-[12.5px] text-fg-muted">
          <Shirt size={14} />
          Outfit matching: {formatCount(d.outfits.photos)} customer photos for {rupees(inr(d.outfits.photoCostMicroUsd))}, and{' '}
          {formatCount(d.outfits.learningCalls)} product learning calls for {rupees(inr(d.outfits.learningCostMicroUsd))}. Both are in the
          totals above.
        </p>
      ) : null}
      {d.wallet && (d.wallet.topUps > 0 || d.wallet.questions > 0 || d.wallet.heldMinor !== 0) ? (
        <p className="flex items-start gap-2 rounded-lg bg-surface-sunken px-3 py-2 text-[12.5px] text-fg-muted">
          <Wallet size={14} className="mt-0.5 shrink-0" />
          <span>
            AI wallets: {formatCount(d.wallet.topUps)} top-ups for {rupees(d.wallet.revenueMinor)} (credit {rupees(d.wallet.creditMinor)}, GST{' '}
            {rupees(d.wallet.gstMinor)}, payment fee {rupees(d.wallet.paymentFeeMinor)}; Razorpay kept {rupees(d.wallet.providerFeeMinor)}).{' '}
            {formatCount(d.wallet.questions)} questions charged {rupees(d.wallet.chargedMinor)} and cost us {rupees(inr(d.wallet.costMicroUsd))}. All
            wallets hold {rupees(d.wallet.heldMinor)} now.
          </span>
        </p>
      ) : null}
      {t.unpricedCalls > 0 ? (
        <p className="rounded-lg bg-warning-soft px-3 py-2 text-[12.5px] text-warning">
          {formatCount(t.unpricedCalls)} calls used a model with no known price, so the cost leaves them out. Set its price on the provider card.
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.55fr_1fr]">
        <div className="grid min-w-0 content-start gap-4">
          <PanelCard
            title={`${SERIES.find((s) => s.value === series)!.label} per day`}
            subtitle={`${d.from} to ${d.to}`}
            action={
              <div className="w-[132px]">
                <Select size="sm" aria-label="Chart" value={series} onValueChange={(v) => setSeries(v as SeriesKey)} options={SERIES} />
              </div>
            }
          >
            <BarChart
              caption={series === 'cost' ? 'Cost per day' : 'Questions per day'}
              data={d.byDay.map((p) => {
                const value = series === 'cost' ? inr(p.costMicroUsd) : p.questions;
                return {
                  key: p.date,
                  label: bucketLabel(Number(p.date.replaceAll('-', '')), 'daily'),
                  value,
                  valueText: series === 'cost' ? rupees(value) : formatCount(value),
                  detail: `${formatCount(p.calls)} calls`,
                };
              })}
              tick={series === 'cost' ? rupeesCompact : formatCount}
              unit={series === 'cost' ? 100 : 1}
              labelHeader="Day"
              valueHeader={series === 'cost' ? 'Cost' : 'Questions'}
              detailHeader="Calls"
              labelPx={48}
            />
          </PanelCard>
          <PanelCard title="By model" subtitle="Calls that reached the model">
            {d.byModel.length === 0 ? (
              <p className="py-3 text-[12px] text-fg-subtle">No calls in this period.</p>
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Model</TH>
                    <TH align="right">Calls</TH>
                    <TH align="right">Input</TH>
                    <TH align="right">Output</TH>
                    <TH align="right">Cost</TH>
                  </TR>
                </THead>
                <tbody>
                  {d.byModel.map((m) => (
                    <TR key={m.model}>
                      <TD className="font-mono text-[12px]">{m.model}</TD>
                      <TD align="right" className="tabular">{formatCount(m.calls)}</TD>
                      <TD align="right" className="tabular">{tokens(m.inputTokens)}</TD>
                      <TD align="right" className="tabular">{tokens(m.outputTokens)}</TD>
                      <TD align="right" className="tabular">
                        {rupees(inr(m.costMicroUsd))}
                        <span className="block text-[11px] text-fg-muted">{dollars(m.costMicroUsd)}</span>
                      </TD>
                    </TR>
                  ))}
                </tbody>
              </Table>
            )}
          </PanelCard>
        </div>
        <div className="grid content-start gap-4">
          <PanelCard title="Top accounts" subtitle={`By cost, ${periodText}`}>
            <RankedBars
              rows={d.topAccounts.map((a) => ({
                id: a.userId,
                label: a.name ?? a.email ?? 'Account',
                value: inr(a.costMicroUsd),
                sub: `${formatCount(a.questions)} questions · last ${formatDateTime(a.lastAskedAt)}`,
                href: `/users/${a.userId}`,
              }))}
              format={rupees}
              empty="Nobody has asked a question in this period."
            />
          </PanelCard>
          <PanelCard title="Latest failures" subtitle="Errors and model declines">
            {d.recentFailures.length === 0 ? (
              <p className="py-3 text-[12px] text-fg-subtle">No failed calls in this period.</p>
            ) : (
              <ul className="space-y-2">
                {d.recentFailures.map((f, i) => (
                  <li key={`${f.at}-${i}`} className="flex items-start gap-2 text-[12.5px]">
                    <Badge tone={f.outcome === 'ERROR' ? 'danger' : 'warning'}>{f.outcome === 'ERROR' ? 'Error' : 'Declined'}</Badge>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-fg">{f.error ?? 'The model declined to answer'}</p>
                      <p className="truncate text-fg-muted">
                        {formatDateTime(f.at)} · {f.model}
                        {f.email ? ` · ${f.email}` : ''}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </PanelCard>
        </div>
      </div>
    </div>
  );
}

'use client';

// System Health: what the server depends on, checked when this page is opened, and how its API has
// been answering for a day. Callvcal's page is a mock-up; nothing here is.

import * as React from 'react';
import { Activity, CircleAlert, Clock, Database, Gauge, ImageIcon, KeyRound, LogIn, RefreshCw, Server, type LucideIcon } from 'lucide-react';
import { MethodChip, StatusCodeChip } from '@/components/admin/chips';
import { BarChart } from '@/components/analytics/charts/bar-chart';
import { PanelCard } from '@/components/dashboard/panels';
import { Facts, SectionCard } from '@/components/frame/detail-page';
import { MetricBand, MetricCard } from '@/components/frame/metric-card';
import { PageShell } from '@/components/shell/page-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import type { HealthState, SystemHealth } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { displayText, formatCount, formatDateTime, formatLogTime } from '@/lib/format';
import { useHealth } from '@/lib/hooks/business-management';

const ICONS: Record<string, LucideIcon> = { database: Database, storage: ImageIcon, google: LogIn, activation: KeyRound };

function HealthBadge({ state }: { state: HealthState }) {
  if (state === 'OK') return <Badge tone="success">Working</Badge>;
  if (state === 'OFF') return <Badge tone="neutral">Off</Badge>;
  return <Badge tone="danger">Down</Badge>;
}

const ms = (n: number | null): string => (n === null ? '—' : `${formatCount(n)} ms`);
const hourLabel = (iso: string): string => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric' });

export default function HealthPage() {
  const query = useHealth();
  const d = query.data;
  return (
    <PageShell title="System Health" subtitle="What the server depends on, and how it has been answering">
      {query.isLoading ? (
        <Card>
          <LoadingState label="Checking…" />
        </Card>
      ) : query.isError || !d ? (
        <Card>
          <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
        </Card>
      ) : (
        <Health health={d} checking={query.isFetching} onCheck={() => void query.refetch()} />
      )}
    </PageShell>
  );
}

function Health({ health: d, checking, onCheck }: { health: SystemHealth; checking: boolean; onCheck: () => void }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[12px] text-fg-muted">Checked {formatLogTime(d.checkedAt)}</p>
        <Button onClick={onCheck} loading={checking}>
          <RefreshCw /> Check again
        </Button>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {d.services.map((s) => {
          const Icon = ICONS[s.id] ?? Server;
          return (
            <Card key={s.id} data-service={s.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-[14px] bg-surface-sunken text-fg-muted">
                    <Icon size={18} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-[14px] font-bold text-fg">{s.name}</h2>
                    <p className="text-[11.5px] text-fg-muted">{s.detail}</p>
                  </div>
                </div>
                <HealthBadge state={s.state} />
              </div>
              {s.latencyMs !== null ? (
                <p className="mt-3 border-t border-border pt-3 text-[12px] text-fg-muted">
                  Answered in <span className="font-semibold text-fg">{ms(s.latencyMs)}</span>
                </p>
              ) : null}
            </Card>
          );
        })}
      </div>

      <MetricBand>
        <MetricCard icon={Activity} label="Requests, 24 hours" value={formatCount(d.api.requests)} />
        <MetricCard icon={CircleAlert} tone={d.api.serverErrors > 0 ? 'danger' : 'success'} label="Server errors" value={formatCount(d.api.serverErrors)} hint={`${formatCount(d.api.clientErrors)} refused requests`} />
        <MetricCard icon={Gauge} tone="info" label="Usual answer" value={ms(d.api.medianMs)} hint="Half are faster" />
        <MetricCard icon={Clock} tone="warning" label="Slow answer" value={ms(d.api.p95Ms)} hint="19 in 20 are faster" />
      </MetricBand>

      <PanelCard title="Requests" subtitle="Per hour · last 24 hours">
        <BarChart
          caption="Requests per hour"
          data={d.api.hours.map((h) => ({
            key: h.startsAt,
            label: hourLabel(h.startsAt),
            value: h.requests,
            valueText: formatCount(h.requests),
            detail: h.serverErrors > 0 ? `${formatCount(h.serverErrors)} server errors` : undefined,
          }))}
          tick={formatCount}
          unit={1}
          labelHeader="Hour"
          valueHeader="Requests"
          detailHeader="Server errors"
          labelPx={48}
        />
      </PanelCard>

      <SectionCard title="Slowest answers, 24 hours" flush>
        {d.api.slowest.length === 0 ? (
          <EmptyState title="No requests yet" />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>When</TH>
                <TH>Method</TH>
                <TH>Endpoint</TH>
                <TH>Status</TH>
                <TH align="right">Took</TH>
              </tr>
            </THead>
            <tbody>
              {d.api.slowest.map((s) => (
                <TR key={s.id}>
                  <TD className="whitespace-nowrap text-[12px] text-fg-muted">{formatLogTime(s.at)}</TD>
                  <TD>
                    <MethodChip method={s.method} />
                  </TD>
                  <TD className="max-w-96 truncate font-mono text-[12px]">{displayText(s.path)}</TD>
                  <TD>
                    <StatusCodeChip status={s.status} />
                  </TD>
                  <TD align="right" className="tabular whitespace-nowrap font-semibold">
                    {ms(s.latencyMs)}
                  </TD>
                </TR>
              ))}
            </tbody>
          </Table>
        )}
      </SectionCard>

      <SectionCard title="This server">
        <Facts
          rows={[
            { label: 'Runs as', value: d.server.environment },
            { label: 'Started', value: formatDateTime(d.server.startedAt) },
            { label: 'Memory', value: `${formatCount(d.server.memoryMb)} MB` },
            { label: 'Node', value: d.server.node },
          ]}
        />
      </SectionCard>
    </div>
  );
}

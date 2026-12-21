'use client';

// Live Operations: the businesses whose sales reach us, from the app or the web, the latest first, with
// today's sales. It refreshes by itself every minute while it is open.

import * as React from 'react';
import { Building2, IndianRupee, Radio, Receipt } from 'lucide-react';
import { KindBadge } from '@/components/business/cells';
import { ListPage } from '@/components/frame/list-page';
import { MetricBand, MetricCard } from '@/components/frame/metric-card';
import { RecordLink } from '@/components/shell/record-link';
import { Badge } from '@/components/ui/badge';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { rupeesCompact, rupeesWhole } from '@/lib/analytics/format';
import type { LiveQuery, LiveState } from '@/lib/api/types';
import { businessName } from '@/lib/business';
import { displayText, formatBusinessDate, formatCount, relativeTime } from '@/lib/format';
import { useLiveBusinesses } from '@/lib/hooks/business-management';
import { useListState } from '@/lib/hooks/list-state';

const STATES: Record<LiveState, { label: string; tone: 'success' | 'neutral' | 'warning' | 'danger'; title: string }> = {
  ONLINE: { label: 'Online', tone: 'success', title: 'Its sales reached us in the last 15 minutes' },
  QUIET: { label: 'Quiet', tone: 'neutral', title: 'No sale in the last 15 minutes' },
  SILENT: { label: 'Silent', tone: 'warning', title: 'Its phones sent nothing for two days' },
  STOPPED: { label: 'Stopped', tone: 'danger', title: 'Its sales upload is switched off, or we suspended it' },
};

export default function LivePage() {
  const list = useListState();
  const [state, setState] = React.useState<'all' | NonNullable<LiveQuery['state']>>('all');
  const query = useLiveBusinesses({ q: list.q, state: state === 'all' ? undefined : state, page: list.page, limit: list.limit });
  const d = query.data;
  const rows = d?.items ?? [];
  return (
    <ListPage
      title="Live Operations"
      subtitle="Businesses selling right now, and what they sold today"
      band={
        <MetricBand>
          <MetricCard icon={Radio} tone="success" label="Businesses online" value={d ? formatCount(d.now.online) : '—'} hint="Sales in the last 15 minutes" />
          <MetricCard icon={Building2} label="Businesses sending sales" value={d ? formatCount(d.now.businesses) : '—'} />
          <MetricCard icon={Receipt} tone="warning" label="Bills today" value={d ? formatCount(d.now.billsToday) : '—'} />
          <MetricCard icon={IndianRupee} tone="success" label="Net sales today" value={d ? rupeesCompact(d.now.netTodayMinor) : '—'} hint="By each business's own day" />
        </MetricBand>
      }
      search={{ value: list.search, onChange: list.setSearch, placeholder: 'Search businesses, owners…', label: 'Search businesses' }}
      filters={[
        {
          label: 'State',
          value: state,
          none: 'all',
          onChange: list.refilter(setState),
          options: [
            { value: 'all', label: 'All' },
            { value: 'ONLINE', label: 'Online' },
            { value: 'SILENT', label: 'Silent' },
            { value: 'STOPPED', label: 'Stopped' },
          ],
        },
      ]}
      query={query}
      skeleton={{ cols: [5, 2, 4, 2, 2, 2, 2, 1], rowHeight: 60 }}
      isEmpty={rows.length === 0}
      empty={
        list.q || state !== 'all'
          ? { title: 'No businesses match', description: 'Try a different search or filter.' }
          : { title: 'No businesses yet', description: 'A business appears here once its sales reach Eatinsta.' }
      }
      pagination={list.pagination(d?.total ?? 0)}
    >
      <Table>
        <THead>
          <tr>
            <TH>Business</TH>
            <TH className="hidden lg:table-cell">Made in</TH>
            <TH className="hidden xl:table-cell">Owner</TH>
            <TH>State</TH>
            <TH>Last sale</TH>
            <TH align="right">Bills today</TH>
            <TH align="right">Net today</TH>
            <TH align="right">Phones</TH>
          </tr>
        </THead>
        <tbody>
          {rows.map((s) => (
            <TR key={s.id}>
              <TD className="max-w-64">
                <RecordLink href={s.kind === 'APP' ? `/businesses/${s.id}?tab=sales` : `/businesses/${s.id}`} className="block truncate font-bold">
                  {businessName(s)}
                </RecordLink>
                <p className="text-[10.5px] text-fg-muted">Business day {formatBusinessDate(s.businessDate)}</p>
              </TD>
              <TD className="hidden lg:table-cell">
                <KindBadge kind={s.kind} />
              </TD>
              <TD className="hidden max-w-52 truncate xl:table-cell">{displayText(s.owner)}</TD>
              <TD>
                <Badge tone={STATES[s.state].tone} title={STATES[s.state].title}>
                  {STATES[s.state].label}
                </Badge>
              </TD>
              <TD className="whitespace-nowrap text-[12px] text-fg-muted">{s.lastSaleAt ? relativeTime(s.lastSaleAt) : 'Never'}</TD>
              <TD align="right" className="tabular font-semibold">
                {formatCount(s.billsToday)}
              </TD>
              <TD align="right" className="tabular whitespace-nowrap font-bold">
                {rupeesWhole(s.netTodayMinor)}
              </TD>
              <TD align="right" className="tabular">
                {s.phones === null ? '—' : formatCount(s.phones)}
              </TD>
            </TR>
          ))}
        </tbody>
      </Table>
    </ListPage>
  );
}

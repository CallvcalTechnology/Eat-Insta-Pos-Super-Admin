'use client';

// Live Operations: the stores uploading to us, the latest first, with today's sales. It refreshes by
// itself every minute while it is open.

import * as React from 'react';
import { IndianRupee, Radio, Receipt, Store } from 'lucide-react';
import { ListPage } from '@/components/frame/list-page';
import { MetricBand, MetricCard } from '@/components/frame/metric-card';
import { RecordLink } from '@/components/shell/record-link';
import { Badge } from '@/components/ui/badge';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { rupeesCompact, rupeesWhole } from '@/lib/analytics/format';
import type { LiveQuery, LiveState } from '@/lib/api/types';
import { displayText, formatBusinessDate, formatCount, relativeTime } from '@/lib/format';
import { useLiveStores } from '@/lib/hooks/business-management';
import { useListState } from '@/lib/hooks/list-state';

const STATES: Record<LiveState, { label: string; tone: 'success' | 'neutral' | 'warning' | 'danger'; title: string }> = {
  ONLINE: { label: 'Online', tone: 'success', title: 'Uploaded in the last 15 minutes' },
  QUIET: { label: 'Quiet', tone: 'neutral', title: 'Uploaded in the last two days' },
  SILENT: { label: 'Silent', tone: 'warning', title: 'No upload for two days' },
  STOPPED: { label: 'Stopped', tone: 'danger', title: 'Its upload is switched off' },
};

export default function LivePage() {
  const list = useListState();
  const [state, setState] = React.useState<'all' | NonNullable<LiveQuery['state']>>('all');
  const query = useLiveStores({ q: list.q, state: state === 'all' ? undefined : state, page: list.page, limit: list.limit });
  const d = query.data;
  const rows = d?.items ?? [];
  return (
    <ListPage
      title="Live Operations"
      subtitle="Stores uploading right now, and what they sold today"
      band={
        <MetricBand>
          <MetricCard icon={Radio} tone="success" label="Stores online" value={d ? formatCount(d.now.online) : '—'} hint="Uploaded in the last 15 minutes" />
          <MetricCard icon={Store} label="Uploading stores" value={d ? formatCount(d.now.stores) : '—'} />
          <MetricCard icon={Receipt} tone="warning" label="Bills today" value={d ? formatCount(d.now.billsToday) : '—'} />
          <MetricCard icon={IndianRupee} tone="success" label="Net sales today" value={d ? rupeesCompact(d.now.netTodayMinor) : '—'} hint="By each store's own business day" />
        </MetricBand>
      }
      search={{ value: list.search, onChange: list.setSearch, placeholder: 'Search stores…', label: 'Search stores' }}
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
      isEmpty={rows.length === 0}
      empty={
        list.q || state !== 'all'
          ? { title: 'No stores match', description: 'Try a different search or filter.' }
          : { title: 'No stores yet', description: 'A store appears here once its phone sends its sales.' }
      }
      pagination={list.pagination(d?.total ?? 0)}
    >
      <Table>
        <THead>
          <tr>
            <TH>Store</TH>
            <TH className="hidden xl:table-cell">Workspace</TH>
            <TH>State</TH>
            <TH>Last upload</TH>
            <TH align="right">Bills today</TH>
            <TH align="right">Net today</TH>
            <TH align="right">Phones</TH>
          </tr>
        </THead>
        <tbody>
          {rows.map((s) => (
            <TR key={s.id}>
              <TD className="max-w-64">
                <RecordLink href={`/restaurants/${s.id}`} className="block truncate font-bold">
                  {displayText(s.name)}
                </RecordLink>
                <p className="text-[10.5px] text-fg-muted">Business day {formatBusinessDate(s.businessDate)}</p>
              </TD>
              <TD className="hidden max-w-52 truncate xl:table-cell">
                {/* An app account's workspace, named after the person: not a business, so no link. */}
                {displayText(s.business.name)}
              </TD>
              <TD>
                <Badge tone={STATES[s.state].tone} title={STATES[s.state].title}>
                  {STATES[s.state].label}
                </Badge>
              </TD>
              <TD className="whitespace-nowrap text-[12px] text-fg-muted">{s.lastUploadAt ? relativeTime(s.lastUploadAt) : 'Never'}</TD>
              <TD align="right" className="tabular font-semibold">
                {formatCount(s.billsToday)}
              </TD>
              <TD align="right" className="tabular whitespace-nowrap font-bold">
                {rupeesWhole(s.netTodayMinor)}
              </TD>
              <TD align="right" className="tabular">
                {formatCount(s.phones)}
              </TD>
            </TR>
          ))}
        </tbody>
      </Table>
    </ListPage>
  );
}

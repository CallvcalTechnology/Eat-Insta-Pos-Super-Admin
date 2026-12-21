'use client';

// Active Business: who billed, or whose phones checked in, with the owner's contact for a call
// (Callvcal's ActiveBusinessesView; its vehicle entries are our bills, its app opens our check-ins).

import * as React from 'react';
import { Building2, IndianRupee, Receipt, Smartphone } from 'lucide-react';
import { BusinessCell, BusinessStatusBadge, KindBadge, OwnerCell } from '@/components/business/cells';
import { MiniBars } from '@/components/dashboard/sparkline';
import { ListPage } from '@/components/frame/list-page';
import { MetricBand, MetricCard } from '@/components/frame/metric-card';
import { Segmented } from '@/components/ui/segmented';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { rupeesCompact, rupeesWhole } from '@/lib/analytics/format';
import type { ActivityRange } from '@/lib/api/types';
import { bucketLabel, formatCount } from '@/lib/format';
import { useActiveBusinesses } from '@/lib/hooks/business-management';
import { useListState } from '@/lib/hooks/list-state';

const IN_RANGE: Record<ActivityRange, string> = { today: 'Today', '7d': 'In the last 7 days', '30d': 'In the last 30 days' };

export default function ActiveBusinessesPage() {
  const list = useListState();
  const [range, setRange] = React.useState<ActivityRange>('7d');
  const [by, setBy] = React.useState<'bills' | 'checkIns'>('bills');
  const query = useActiveBusinesses({ range, by, page: list.page, limit: list.limit });
  const d = query.data;
  const rows = d?.items ?? [];
  const labels = (d?.dates ?? []).map((x) => bucketLabel(x, 'daily'));
  const bills = by === 'bills';
  return (
    <ListPage
      title="Active Business"
      subtitle="Businesses billing in the app or on the web, with the owner's contact for outreach"
      band={
        <MetricBand>
          <MetricCard icon={Building2} label="Businesses billing" value={d ? formatCount(d.summary.billing) : '—'} hint={IN_RANGE[range]} />
          <MetricCard icon={Receipt} tone="warning" label="Bills" value={d ? formatCount(d.summary.bills) : '—'} hint={IN_RANGE[range]} />
          <MetricCard icon={IndianRupee} tone="success" label="Net sales" value={d ? rupeesCompact(d.summary.netMinor) : '—'} hint="Billed less refunds" />
          <MetricCard
            icon={Smartphone}
            tone="info"
            label="Phones checked in"
            value={d ? formatCount(d.summary.phones) : '—'}
            hint={d ? `${formatCount(d.summary.checkIns)} check-ins from ${formatCount(d.summary.checkedIn)} businesses` : undefined}
          />
        </MetricBand>
      }
      beside={
        <>
          <Segmented
            aria-label="Range"
            value={range}
            onChange={list.refilter(setRange)}
            options={[
              { value: 'today', label: 'Today' },
              { value: '7d', label: '7 days' },
              { value: '30d', label: '30 days' },
            ]}
          />
          <Segmented
            aria-label="Activity"
            value={by}
            onChange={list.refilter(setBy)}
            options={[
              { value: 'bills', label: 'Bills' },
              { value: 'checkIns', label: 'App check-ins' },
            ]}
          />
        </>
      }
      query={query}
      skeleton={{ cols: [5, 4, 2, 2, 2, 3, 2] }}
      isEmpty={rows.length === 0}
      empty={{
        title: bills ? 'No bills in this range' : 'No check-ins in this range',
        description: bills ? 'A business appears here once it bills on the web, or its phone sends a bill.' : 'A business appears here once its phone checks in.',
      }}
      pagination={list.pagination(d?.total ?? 0)}
    >
      <Table>
        <THead>
          <tr>
            <TH>Business</TH>
            <TH>Owner</TH>
            <TH className="hidden lg:table-cell">Made in</TH>
            <TH>Status</TH>
            <TH align="right">{bills ? 'Bills' : 'Check-ins'}</TH>
            <TH className="w-40">Trend</TH>
            <TH align="right">{bills ? 'Net sales' : 'Phones'}</TH>
          </tr>
        </THead>
        <tbody>
          {rows.map((b) => (
            <TR key={b.id}>
              <TD className="max-w-64">
                <BusinessCell business={b} />
              </TD>
              <TD className="max-w-52">
                <OwnerCell business={b} />
              </TD>
              <TD className="hidden lg:table-cell">
                <KindBadge kind={b.kind} />
              </TD>
              <TD>
                <BusinessStatusBadge status={b.status} />
              </TD>
              <TD align="right" className="tabular text-[14px] font-bold">
                {formatCount(bills ? b.bills : b.checkIns)}
              </TD>
              <TD>
                <MiniBars values={bills ? b.billsSeries : b.checkInsSeries} labels={labels} unit={bills ? 'bills' : 'check-ins'} />
              </TD>
              <TD align="right" className="tabular whitespace-nowrap font-semibold">
                {bills ? rupeesWhole(b.netMinor) : formatCount(b.phones)}
              </TD>
            </TR>
          ))}
        </tbody>
      </Table>
    </ListPage>
  );
}

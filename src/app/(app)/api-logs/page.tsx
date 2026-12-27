'use client';

import * as React from 'react';
import { MethodChip, StatusCodeChip } from '@/components/admin/chips';
import { ExportButton } from '@/components/admin/export-button';
import { ListPage } from '@/components/frame/list-page';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { platformApi } from '@/lib/api/endpoints';
import type { StatusClass } from '@/lib/api/types';
import { displayText, formatLogTime } from '@/lib/format';
import { APP_LABEL } from '@/lib/marketing';
import { useApiLogs } from '@/lib/hooks/admin-management';
import { useListState } from '@/lib/hooks/list-state';
import { cn } from '@/lib/utils';

/** An answer that took this long is worth a look, and is recorded whoever asked (pos-backend api-log.ts). */
const SLOW_MS = 1000;

export default function ApiLogsPage() {
  const list = useListState();
  const [status, setStatus] = React.useState<'all' | StatusClass>('all');
  const [app, setApp] = React.useState('all');
  const filters = { q: list.q, status: status === 'all' ? undefined : status, app: app === 'all' ? undefined : app };
  const query = useApiLogs({ ...filters, page: list.page, limit: list.limit });
  const rows = query.data?.items ?? [];
  return (
    <ListPage
      title="API Logs"
      subtitle="All of this console’s requests, and failed or slow ones from phones and websites"
      search={{ value: list.search, onChange: list.setSearch, placeholder: 'Search endpoint, app, actor, IP…', label: 'Search API logs' }}
      filters={[
        {
          label: 'Status',
          value: status,
          none: 'all',
          onChange: list.refilter(setStatus),
          options: [
            { value: 'all', label: 'All' },
            { value: '2xx', label: '2xx' },
            { value: '4xx', label: '4xx' },
            { value: '5xx', label: '5xx' },
          ],
        },
        {
          // The name each app sends in X-Client-App (backend D85).
          label: 'App',
          value: app,
          none: 'all',
          onChange: list.refilter(setApp),
          options: [{ value: 'all', label: 'All apps' }, ...Object.values(APP_LABEL).map((name) => ({ value: name, label: name }))],
        },
      ]}
      actions={
        <ExportButton
          name="api-logs.csv"
          limit={1000}
          load={(limit) => platformApi.apiLogs({ ...filters, limit })}
          toRow={(e) => ({ When: e.at, Method: e.method, Endpoint: e.path, Status: e.status, 'Latency ms': e.latencyMs, App: e.clientApp, Actor: e.actorName, IP: e.ipAddress })}
        />
      }
      query={query}
      isEmpty={rows.length === 0}
      empty={
        list.q || status !== 'all' || app !== 'all'
          ? { title: 'Nothing matches', description: 'Try a different search or filter.' }
          : { title: 'Nothing recorded yet', description: 'A request that is recorded shows here a few seconds after it is made.' }
      }
      pagination={list.pagination(query.data?.total ?? 0)}
    >
      <Table>
        <THead>
          <tr>
            <TH>When</TH>
            <TH>Method</TH>
            <TH>Endpoint</TH>
            <TH>Status</TH>
            <TH align="right">Latency</TH>
            <TH className="hidden md:table-cell">App</TH>
            <TH>Actor</TH>
            <TH className="hidden lg:table-cell">IP</TH>
          </tr>
        </THead>
        <tbody>
          {rows.map((e) => (
            <TR key={e.id}>
              <TD className="whitespace-nowrap text-[12px] text-fg-muted">{formatLogTime(e.at)}</TD>
              <TD>
                <MethodChip method={e.method} />
              </TD>
              <TD className="max-w-96 truncate font-mono text-[12px]" title={e.path}>
                {displayText(e.path)}
              </TD>
              <TD>
                <StatusCodeChip status={e.status} />
              </TD>
              <TD align="right" className={cn('tabular whitespace-nowrap text-[12px] font-semibold', e.latencyMs >= SLOW_MS ? 'text-danger' : 'text-fg-muted')}>
                {e.latencyMs} ms
              </TD>
              <TD className="hidden whitespace-nowrap text-[12px] md:table-cell">{displayText(e.clientApp)}</TD>
              <TD className="whitespace-nowrap text-[12px]">{displayText(e.actorName)}</TD>
              <TD className="hidden whitespace-nowrap font-mono text-[11.5px] text-fg-muted lg:table-cell">{e.ipAddress ?? '—'}</TD>
            </TR>
          ))}
        </tbody>
      </Table>
    </ListPage>
  );
}

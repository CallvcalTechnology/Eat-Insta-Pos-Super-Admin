'use client';

// Server Logs: the last lines this server logged. They are kept in memory, so a restart empties
// them and there is nothing to page.

import * as React from 'react';
import { RefreshCw } from 'lucide-react';
import { ExportButton } from '@/components/admin/export-button';
import { ListPage } from '@/components/frame/list-page';
import { Button } from '@/components/ui/button';
import { platformApi } from '@/lib/api/endpoints';
import type { ServerLogLevel } from '@/lib/api/types';
import { displayText, formatLogTime } from '@/lib/format';
import { useServerLogs } from '@/lib/hooks/admin-management';
import { useListState } from '@/lib/hooks/list-state';
import { cn } from '@/lib/utils';

const LEVELS: Record<ServerLogLevel, { label: string; tone: string }> = {
  info: { label: 'INFO', tone: 'bg-info-soft text-info' },
  warn: { label: 'WARN', tone: 'bg-warning-soft text-warning' },
  error: { label: 'ERROR', tone: 'bg-danger-soft text-danger' },
};

export default function ServerLogsPage() {
  const list = useListState();
  const [level, setLevel] = React.useState<'all' | ServerLogLevel>('all');
  const filters = { q: list.q, level: level === 'all' ? undefined : level };
  const query = useServerLogs(filters);
  const rows = query.data?.items ?? [];
  return (
    <ListPage
      bare
      title="Server Logs"
      subtitle="The last lines this server logged since it started"
      search={{ value: list.search, onChange: list.setSearch, placeholder: 'Search logs, services…', label: 'Search server logs' }}
      filters={[
        {
          label: 'Level',
          value: level,
          none: 'all',
          onChange: list.refilter(setLevel),
          options: [{ value: 'all', label: 'All' }, ...Object.entries(LEVELS).map(([value, m]) => ({ value, label: m.label }))],
        },
      ]}
      actions={
        <>
          <Button onClick={() => void query.refetch()} loading={query.isFetching && !query.isLoading}>
            <RefreshCw /> Refresh
          </Button>
          <ExportButton
            name="server-logs.csv"
            limit={1000}
            load={async () => {
              const { items } = await platformApi.serverLogs(filters);
              return { items, total: items.length, page: 1, limit: items.length };
            }}
            toRow={(l) => ({ When: l.at, Level: l.level, Service: l.service, Message: l.message })}
          />
        </>
      }
      query={query}
      isEmpty={rows.length === 0}
      empty={
        list.q || level !== 'all'
          ? { title: 'No log lines', description: 'Try a different search or level.' }
          : { title: 'No log lines yet', description: 'Warnings, errors and notices show here as the server logs them.' }
      }
    >
      {/* A console is dark in either theme. */}
      <div className="dark overflow-hidden rounded-[14px] border border-border bg-bg">
        <ul className="divide-y divide-white/5 font-mono text-[12px]">
          {rows.map((l) => (
            <li key={l.id} className="flex items-start gap-3 px-4 py-2 hover:bg-white/[0.03]">
              <span className="shrink-0 text-fg-subtle">{formatLogTime(l.at)}</span>
              <span className={cn('shrink-0 rounded-[6px] px-1.5 py-0.5 text-[10px] font-bold', LEVELS[l.level].tone)}>{LEVELS[l.level].label}</span>
              <span className="shrink-0 text-primary-soft-fg">[{displayText(l.service)}]</span>
              <span className="min-w-0 flex-1 text-fg [overflow-wrap:anywhere]">{displayText(l.message)}</span>
            </li>
          ))}
        </ul>
      </div>
    </ListPage>
  );
}

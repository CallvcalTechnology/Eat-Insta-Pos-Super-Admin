'use client';

// Registered stores (registration, cloud sync and recovery, 2026-12-17): every store
// the Eatinsta IQ app registered, with its Business Key, owner and cloud backup.
// Search by name, Business Key, GSTIN, phone, city or owner email.

import * as React from 'react';
import { ListPage } from '@/components/frame/list-page';
import { RecordLink } from '@/components/shell/record-link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { GeoCredit, IpPlaceText } from '@/components/geo/ip-place';
import { displayText, formatPhone, relativeTime } from '@/lib/format';
import { useAppBusinesses } from '@/lib/hooks/app-businesses';
import { useListState } from '@/lib/hooks/list-state';
import type { AppBusinessSummary } from '@/lib/api/types';

type YesNo = 'all' | 'yes' | 'no';
const asFilter = (v: YesNo): boolean | undefined => (v === 'all' ? undefined : v === 'yes');

export default function AppBusinessesPage() {
  const list = useListState();
  const { q } = list;
  const [verified, setVerified] = React.useState<YesNo>('all');
  const [backup, setBackup] = React.useState<YesNo>('all');
  const query = useAppBusinesses({
    q,
    verified: asFilter(verified),
    backup: asFilter(backup),
    page: list.page,
    limit: list.limit,
  });
  const rows = query.data?.items ?? [];
  const narrowed = Boolean(q) || verified !== 'all' || backup !== 'all';

  return (
    <ListPage
      title="Registered stores"
      subtitle="Every store the app registered, with its Business Key and cloud backup."
      search={{
        value: list.search,
        onChange: list.setSearch,
        placeholder: 'Name, Business Key, GSTIN, phone, owner email…',
        label: 'Search registered stores',
      }}
      filters={[
        {
          label: 'Owner',
          value: verified,
          none: 'all',
          onChange: list.refilter(setVerified),
          options: [
            { value: 'all', label: 'All' },
            { value: 'yes', label: 'Verified owner' },
            { value: 'no', label: 'No verified owner' },
          ],
        },
        {
          label: 'Cloud backup',
          value: backup,
          none: 'all',
          onChange: list.refilter(setBackup),
          options: [
            { value: 'all', label: 'All' },
            { value: 'yes', label: 'Has a backup' },
            { value: 'no', label: 'No backup' },
          ],
        },
      ]}
      query={query}
      isEmpty={rows.length === 0}
      empty={
        narrowed
          ? {
              title: q ? `No stores match “${q}”` : 'No stores match',
              description: 'Search by store name, Business Key, GSTIN, phone, city or owner email.',
              action: q ? (
                <Button size="sm" onClick={() => list.setSearch('')}>
                  Clear search
                </Button>
              ) : undefined,
            }
          : {
              title: 'No registered stores yet',
              description: 'A store appears here once its phone is online after the app update.',
            }
      }
      pagination={list.pagination(query.data?.total ?? 0)}
    >
      <AppBusinessesTable rows={rows} />
    </ListPage>
  );
}

function AppBusinessesTable({ rows }: { rows: AppBusinessSummary[] }) {
  return (
    <Table>
      <THead>
        <tr>
          <TH>Store</TH>
          <TH>Business Key</TH>
          <TH className="hidden md:table-cell">Owner</TH>
          <TH className="hidden lg:table-cell">GSTIN</TH>
          <TH className="hidden lg:table-cell">Contact</TH>
          <TH className="hidden xl:table-cell">
            Registered from <GeoCredit compact />
          </TH>
          <TH>Cloud backup</TH>
          <TH className="hidden md:table-cell">Updated</TH>
        </tr>
      </THead>
      <tbody>
        {rows.map((b) => (
          <TR key={b.id}>
            <TD className="max-w-64">
              <RecordLink href={`/app-businesses/${b.id}`} className="block truncate font-semibold">
                {displayText(b.name)}
              </RecordLink>
              <div className="truncate text-xs text-fg-muted">
                {[b.category, b.city].filter(Boolean).join(' · ') || '—'}
              </div>
            </TD>
            <TD className="whitespace-nowrap font-mono text-xs">{b.businessKey}</TD>
            <TD className="hidden max-w-56 md:table-cell">
              {b.owner ? (
                <RecordLink href={`/users/${b.owner.id}`} className="block truncate">
                  {b.owner.email ?? b.owner.name}
                </RecordLink>
              ) : (
                <Badge tone="neutral">Not verified</Badge>
              )}
            </TD>
            <TD className="hidden font-mono text-xs lg:table-cell">{displayText(b.gstin)}</TD>
            <TD className="hidden whitespace-nowrap lg:table-cell">{formatPhone(b.phone)}</TD>
            <TD className="hidden max-w-56 text-xs text-fg-muted xl:table-cell">
              <IpPlaceText place={b.registeredFrom} showIp={false} />
            </TD>
            <TD className="whitespace-nowrap text-fg-muted">
              {b.lastBackupAt ? relativeTime(b.lastBackupAt) : <Badge tone="neutral">None</Badge>}
            </TD>
            <TD className="hidden whitespace-nowrap text-fg-muted md:table-cell">{relativeTime(b.updatedAt)}</TD>
          </TR>
        ))}
      </tbody>
    </Table>
  );
}

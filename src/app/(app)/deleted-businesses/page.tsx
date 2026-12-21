'use client';

// Deleted Business: closed ones, the latest first. There is no permanent delete here on purpose.

import { RotateCcw } from 'lucide-react';
import { ExportButton } from '@/components/admin/export-button';
import { BusinessCell, KindBadge, OwnerCell } from '@/components/business/cells';
import { ListPage } from '@/components/frame/list-page';
import { Button } from '@/components/ui/button';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { platformApi } from '@/lib/api/endpoints';
import { businessName, KIND_LABEL } from '@/lib/business';
import { displayText, formatDateTime } from '@/lib/format';
import { useBusinesses, useBusinessStatus } from '@/lib/hooks/business-management';
import { useListState } from '@/lib/hooks/list-state';

export default function DeletedBusinessesPage() {
  const list = useListState();
  const filters = { q: list.q, status: 'CLOSED' as const };
  const query = useBusinesses({ ...filters, page: list.page, limit: list.limit });
  const rows = query.data?.items ?? [];
  const change = useBusinessStatus();
  return (
    <ListPage
      title="Deleted Business"
      subtitle="Closed businesses. Nothing is erased; restore any of them at any time"
      search={{ value: list.search, onChange: list.setSearch, placeholder: 'Search deleted businesses…', label: 'Search deleted businesses' }}
      actions={
        <ExportButton
          name="deleted-businesses.csv"
          limit={200}
          load={(limit) => platformApi.businesses.list({ ...filters, limit })}
          toRow={(b) => ({ Business: businessName(b), 'Made in': KIND_LABEL[b.kind], Owner: b.owner?.name, Email: b.owner?.email, Phone: b.contactPhone, Closed: b.statusChangedAt, By: b.statusChangedBy, Reason: b.statusReason })}
        />
      }
      query={query}
      skeleton={{ cols: [5, 4, 2, 3, 2, 4, 2] }}
      isEmpty={rows.length === 0}
      empty={
        list.q
          ? { title: `No deleted businesses match “${list.q}”` }
          : { title: 'No deleted businesses', description: 'Closed businesses land here and can be restored at any time.' }
      }
      pagination={list.pagination(query.data?.total ?? 0)}
    >
      <Table>
        <THead>
          <tr>
            <TH>Business</TH>
            <TH>Owner</TH>
            <TH className="hidden lg:table-cell">Made in</TH>
            <TH>Closed</TH>
            <TH>By</TH>
            <TH>Reason</TH>
            <TH align="right">
              <span className="sr-only">Actions</span>
            </TH>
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
              <TD className="whitespace-nowrap text-[12px] text-fg-muted">{formatDateTime(b.statusChangedAt)}</TD>
              <TD className="whitespace-nowrap">{displayText(b.statusChangedBy)}</TD>
              <TD className="max-w-72 truncate text-fg-muted" title={displayText(b.statusReason)}>
                {displayText(b.statusReason)}
              </TD>
              <TD align="right">
                <Button
                  size="sm"
                  aria-label={`Restore ${businessName(b)}`}
                  loading={change.isPending && change.variables?.id === b.id}
                  onClick={() => change.mutate({ id: b.id, change: 'RESTORE' })}
                >
                  <RotateCcw /> Restore
                </Button>
              </TD>
            </TR>
          ))}
        </tbody>
      </Table>
    </ListPage>
  );
}

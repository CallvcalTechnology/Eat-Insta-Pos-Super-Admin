'use client';

// Blocked Users and Deleted Users: one page, differing only in words (Callvcal's two views).

import { RotateCcw } from 'lucide-react';
import { ExportButton } from '@/components/admin/export-button';
import { ListPage } from '@/components/frame/list-page';
import { UserCell } from '@/components/users/cells';
import { Button } from '@/components/ui/button';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { platformApi } from '@/lib/api/endpoints';
import { displayText, formatCount, formatDateTime } from '@/lib/format';
import { useUsers, useUserStatus } from '@/lib/hooks/business-management';
import { useListState } from '@/lib/hooks/list-state';

const WORDS = {
  BLOCKED: {
    title: 'Blocked Users',
    subtitle: 'Accounts that cannot sign in until they are unblocked',
    when: 'Blocked',
    back: 'Unblock',
    change: 'UNBLOCK',
    file: 'blocked-users.csv',
    empty: 'A blocked account lands here with its reason.',
  },
  DELETED: {
    title: 'Deleted Users',
    subtitle: 'Deleted accounts. Nothing is erased; restore any of them',
    when: 'Deleted',
    back: 'Restore',
    change: 'RESTORE',
    file: 'deleted-users.csv',
    empty: 'A deleted account lands here and can be restored.',
  },
} as const;

export function OutUsersPage({ status }: { status: keyof typeof WORDS }) {
  const w = WORDS[status];
  const list = useListState();
  const filters = { q: list.q, status };
  const query = useUsers({ ...filters, page: list.page, limit: list.limit });
  const rows = query.data?.items ?? [];
  const change = useUserStatus();
  return (
    <ListPage
      title={w.title}
      subtitle={w.subtitle}
      search={{ value: list.search, onChange: list.setSearch, placeholder: `Search ${w.title.toLowerCase()}…`, label: `Search ${w.title.toLowerCase()}` }}
      actions={
        <ExportButton
          name={w.file}
          limit={200}
          load={(limit) => platformApi.users.list({ ...filters, limit })}
          toRow={(u) => ({ User: u.name, Email: u.email, 'Mobile number': u.phone, [w.when]: u.statusChangedAt, By: u.statusChangedBy, Reason: u.statusReason })}
        />
      }
      query={query}
      isEmpty={rows.length === 0}
      empty={list.q ? { title: `No one matches “${list.q}”` } : { title: `No ${w.title.toLowerCase()}`, description: w.empty }}
      pagination={list.pagination(query.data?.total ?? 0)}
    >
      <Table>
        <THead>
          <tr>
            <TH>User</TH>
            <TH align="right">Businesses</TH>
            <TH>{w.when}</TH>
            <TH>By</TH>
            <TH>Reason</TH>
            <TH align="right">
              <span className="sr-only">Actions</span>
            </TH>
          </tr>
        </THead>
        <tbody>
          {rows.map((u) => (
            <TR key={u.id}>
              <TD className="max-w-64">
                <UserCell user={u} />
              </TD>
              <TD align="right" className="tabular font-semibold">
                {formatCount(u.businesses.length)}
              </TD>
              <TD className="whitespace-nowrap text-[12px] text-fg-muted">{formatDateTime(u.statusChangedAt)}</TD>
              <TD className="whitespace-nowrap">{displayText(u.statusChangedBy)}</TD>
              <TD className="max-w-72 truncate text-fg-muted" title={displayText(u.statusReason)}>
                {displayText(u.statusReason)}
              </TD>
              <TD align="right">
                <Button
                  size="sm"
                  aria-label={`${w.back} ${displayText(u.name)}`}
                  loading={change.isPending && change.variables?.id === u.id}
                  onClick={() => change.mutate({ id: u.id, change: w.change })}
                >
                  <RotateCcw /> {w.back}
                </Button>
              </TD>
            </TR>
          ))}
        </tbody>
      </Table>
    </ListPage>
  );
}

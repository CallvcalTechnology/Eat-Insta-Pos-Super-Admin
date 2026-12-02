'use client';

// All Users: every account, newest first (Callvcal's PlatformUsersView).

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Ban, ExternalLink, LogOut, RotateCcw, Trash2 } from 'lucide-react';
import { ExportButton } from '@/components/admin/export-button';
import { ListPage } from '@/components/frame/list-page';
import { AccountStatusBadge, BusinessesCell, signInText, UserCell } from '@/components/users/cells';
import { UserStatusDialog, type UserDialog } from '@/components/users/status-dialogs';
import { RowMenu, RowMenuItem, RowMenuSeparator } from '@/components/ui/menu';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { platformApi } from '@/lib/api/endpoints';
import type { UserQuery } from '@/lib/api/types';
import { displayText, formatCount, formatDate, formatPhone, relativeTime } from '@/lib/format';
import { useUsers, useUserStatus } from '@/lib/hooks/business-management';
import { useListState } from '@/lib/hooks/list-state';

type Kind = NonNullable<UserQuery['kind']>;
type Provider = NonNullable<UserQuery['provider']>;

export default function UsersPage() {
  const router = useRouter();
  const list = useListState();
  const [status, setStatus] = React.useState<'all' | 'ACTIVE' | 'BLOCKED'>('all');
  const [kind, setKind] = React.useState<'all' | Kind>('all');
  const [provider, setProvider] = React.useState<'all' | Provider>('all');
  const [dialog, setDialog] = React.useState<UserDialog | null>(null);
  const change = useUserStatus();

  const filters: UserQuery = {
    q: list.q,
    status: status === 'all' ? undefined : status,
    kind: kind === 'all' ? undefined : kind,
    provider: provider === 'all' ? undefined : provider,
  };
  const query = useUsers({ ...filters, page: list.page, limit: list.limit });
  const rows = query.data?.items ?? [];
  const narrowed = list.q || status !== 'all' || kind !== 'all' || provider !== 'all';

  return (
    <>
      <ListPage
        title="All Users"
        subtitle="Every account on Eatinsta, across every business"
        search={{ value: list.search, onChange: list.setSearch, placeholder: 'Search users, emails, phones…', label: 'Search users' }}
        filters={[
          {
            label: 'Status',
            value: status,
            none: 'all',
            onChange: list.refilter(setStatus),
            options: [
              { value: 'all', label: 'All' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'BLOCKED', label: 'Blocked' },
            ],
          },
          {
            label: 'Who',
            value: kind,
            none: 'all',
            onChange: list.refilter(setKind),
            options: [
              { value: 'all', label: 'All' },
              { value: 'BUSINESS', label: 'In a business' },
              { value: 'NONE', label: 'In no business' },
              { value: 'ADMIN', label: 'Eatinsta admins' },
            ],
          },
          {
            label: 'Signs in with',
            value: provider,
            none: 'all',
            onChange: list.refilter(setProvider),
            options: [
              { value: 'all', label: 'All' },
              { value: 'PHONE_OTP', label: 'Mobile' },
              { value: 'PASSWORD', label: 'Email' },
              { value: 'GOOGLE', label: 'Google' },
            ],
          },
        ]}
        actions={
          <ExportButton
            name="users.csv"
            limit={200}
            load={(limit) => platformApi.users.list({ ...filters, limit })}
            toRow={(u) => ({
              User: u.name,
              Email: u.email,
              Phone: u.phone,
              Status: u.status,
              'Signs in with': signInText(u.signsInWith),
              Businesses: u.businesses.map((b) => b.name).join('; '),
              Installs: u.installs,
              'Last sign-in': u.lastLoginAt,
              Created: u.createdAt,
            })}
          />
        }
        query={query}
        isEmpty={rows.length === 0}
        empty={narrowed ? { title: 'No users match', description: 'Search by name, email, phone or ID.' } : { title: 'No users yet' }}
        pagination={list.pagination(query.data?.total ?? 0)}
      >
        <Table>
          <THead>
            <tr>
              <TH>User</TH>
              <TH>Status</TH>
              <TH>Business</TH>
              <TH className="hidden 2xl:table-cell">Mobile</TH>
              <TH className="hidden xl:table-cell">Signs in with</TH>
              <TH align="right" className="hidden min-[1400px]:table-cell">
                Installs
              </TH>
              <TH className="hidden lg:table-cell">Last sign-in</TH>
              <TH className="hidden xl:table-cell">Created</TH>
              <TH className="w-12" align="right">
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <tbody>
            {rows.map((u) => (
              <TR
                key={u.id}
                className="cursor-pointer"
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('a,button,[role=menuitem]')) return;
                  router.push(`/users/${u.id}`);
                }}
              >
                <TD className="max-w-64">
                  <UserCell user={u} />
                </TD>
                <TD>
                  <AccountStatusBadge status={u.status} />
                </TD>
                <TD className="max-w-52">
                  <BusinessesCell businesses={u.businesses} />
                </TD>
                <TD className="hidden whitespace-nowrap text-[12.5px] 2xl:table-cell">{formatPhone(u.phone)}</TD>
                <TD className="hidden whitespace-nowrap text-[12px] text-fg-muted xl:table-cell">{signInText(u.signsInWith)}</TD>
                <TD align="right" className="tabular hidden font-semibold min-[1400px]:table-cell">
                  {formatCount(u.installs)}
                </TD>
                <TD className="hidden whitespace-nowrap text-[12px] text-fg-muted lg:table-cell">{u.lastLoginAt ? relativeTime(u.lastLoginAt) : 'Never'}</TD>
                <TD className="hidden whitespace-nowrap text-[12px] text-fg-muted xl:table-cell">{formatDate(u.createdAt)}</TD>
                <TD align="right">
                  <RowMenu label={`Actions for ${displayText(u.name)}`}>
                    <RowMenuItem onSelect={() => router.push(`/users/${u.id}`)}>
                      <ExternalLink /> View details
                    </RowMenuItem>
                    {/* An admin's account is managed in Admin Management; the server refuses it here too. */}
                    {u.isAdmin ? null : (
                      <>
                        <RowMenuSeparator />
                        {u.status === 'ACTIVE' ? (
                          <RowMenuItem onSelect={() => change.mutate({ id: u.id, change: 'SIGN_OUT' })}>
                            <LogOut /> Sign out everywhere
                          </RowMenuItem>
                        ) : null}
                        {u.status === 'BLOCKED' ? (
                          <RowMenuItem onSelect={() => change.mutate({ id: u.id, change: 'UNBLOCK' })}>
                            <RotateCcw /> Unblock
                          </RowMenuItem>
                        ) : (
                          <RowMenuItem danger onSelect={() => setDialog({ change: 'BLOCK', user: u })}>
                            <Ban /> Block
                          </RowMenuItem>
                        )}
                        <RowMenuItem danger onSelect={() => setDialog({ change: 'DELETE', user: u })}>
                          <Trash2 /> Delete
                        </RowMenuItem>
                      </>
                    )}
                  </RowMenu>
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      </ListPage>
      {dialog ? <UserStatusDialog dialog={dialog} onClose={() => setDialog(null)} /> : null}
    </>
  );
}

'use client';

// Admin User: who may use this console, and with which role.

import * as React from 'react';
import { Ban, RotateCcw, Trash2, UserCog, UserPlus } from 'lucide-react';
import { AddAdminDialog, type AddMode } from '@/components/admin/add-admin-dialog';
import { ChangeRoleDialog } from '@/components/admin/change-role-dialog';
import { AdminStatusBadge, RoleChip } from '@/components/admin/chips';
import { ExportButton } from '@/components/admin/export-button';
import { ListPage } from '@/components/frame/list-page';
import { Avatar } from '@/components/shell/avatar';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm';
import { RowMenu, RowMenuItem, RowMenuSeparator } from '@/components/ui/menu';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import { platformApi } from '@/lib/api/endpoints';
import type { AdminStatus, AdminUser } from '@/lib/api/types';
import { displayText, formatDateTime, formatPhone } from '@/lib/format';
import { useAdmins, useRemoveAdmin, useRoleBoard, useUpdateAdmin } from '@/lib/hooks/admin-management';
import { useListState } from '@/lib/hooks/list-state';

type StatusFilter = 'all' | AdminStatus;

const loginOf = (a: AdminUser) => (a.email ? displayText(a.email) : formatPhone(a.phone));

export default function AdminUsersPage() {
  const list = useListState();
  const [status, setStatus] = React.useState<StatusFilter>('all');
  const [roleId, setRoleId] = React.useState('all');
  const [adding, setAdding] = React.useState<AddMode | null>(null);
  const [changing, setChanging] = React.useState<AdminUser | null>(null);
  const [removing, setRemoving] = React.useState<AdminUser | null>(null);

  const filters = { q: list.q, status: status === 'all' ? undefined : status, roleId: roleId === 'all' ? undefined : roleId };
  const query = useAdmins({ ...filters, page: list.page, limit: list.limit });
  const rows = query.data?.items ?? [];
  const roles = useRoleBoard('roles').data?.roles ?? [];
  const update = useUpdateAdmin();
  const remove = useRemoveAdmin();

  return (
    <>
      <ListPage
        title="Admin Users"
        subtitle="Manage admin console members and their access"
        search={{ value: list.search, onChange: list.setSearch, placeholder: 'Search admins…', label: 'Search admins' }}
        filters={[
          {
            label: 'Status',
            value: status,
            none: 'all',
            onChange: list.refilter(setStatus),
            options: [
              { value: 'all', label: 'All' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'INVITED', label: 'Invited' },
              { value: 'SUSPENDED', label: 'Suspended' },
              { value: 'REMOVED', label: 'Removed' },
            ],
          },
          {
            label: 'Role',
            value: roleId,
            none: 'all',
            onChange: list.refilter(setRoleId),
            options: [{ value: 'all', label: 'All' }, ...roles.map((r) => ({ value: r.id, label: r.name }))],
          },
        ]}
        actions={
          <>
            <ExportButton
              name="admin-users.csv"
              limit={200}
              load={(limit) => platformApi.admins.list({ ...filters, limit })}
              toRow={(a) => ({ Admin: a.name, Email: a.email, Phone: a.phone, Role: a.role.name, Status: a.status, 'Last active': a.lastActiveAt, Added: a.addedAt })}
            />
            <Button variant="primary" onClick={() => setAdding('password')} disabled={roles.length === 0}>
              <UserPlus /> Add admin
            </Button>
            <Button onClick={() => setAdding('mobile')} disabled={roles.length === 0}>
              Invite by mobile
            </Button>
          </>
        }
        query={query}
        isEmpty={rows.length === 0}
        empty={
          list.q || status !== 'all' || roleId !== 'all'
            ? { title: 'No admins match', description: 'Try a different search or filter.' }
            : { title: 'No admins', description: 'Add a teammate to the console.' }
        }
        pagination={list.pagination(query.data?.total ?? 0)}
      >
        <Table>
          <THead>
            <tr>
              <TH>Admin</TH>
              <TH>Role</TH>
              <TH>Status</TH>
              <TH>Last active</TH>
              <TH className="w-12" align="right">
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <tbody>
            {rows.map((a) => (
              <TR key={a.id}>
                <TD>
                  <div className="flex items-center gap-2.5">
                    <Avatar name={a.name} color={a.role.color} />
                    <div className="min-w-0">
                      <p className="truncate font-bold text-fg">
                        {displayText(a.name)}
                        {a.isYou ? <span className="ml-1.5 text-[11px] font-semibold text-fg-subtle">you</span> : null}
                      </p>
                      <p className="truncate text-[11.5px] text-fg-muted">{loginOf(a)}</p>
                    </div>
                  </div>
                </TD>
                <TD>
                  <RoleChip role={a.role} />
                </TD>
                <TD>
                  <AdminStatusBadge status={a.status} />
                </TD>
                <TD className="whitespace-nowrap text-[12px] text-fg-muted">{formatDateTime(a.lastActiveAt)}</TD>
                <TD align="right">
                  <RowMenu label={`Actions for ${displayText(a.name)}`}>
                    {a.status === 'REMOVED' ? (
                      <RowMenuItem onSelect={() => remove.mutate({ id: a.id, restore: true })}>
                        <RotateCcw /> Restore
                      </RowMenuItem>
                    ) : (
                      <>
                        <RowMenuItem onSelect={() => setChanging(a)}>
                          <UserCog /> Change role
                        </RowMenuItem>
                        {/* Nobody suspends or removes themselves; the server refuses it too. */}
                        {a.isYou ? null : (
                          <>
                            <RowMenuSeparator />
                            {a.status === 'SUSPENDED' ? (
                              <RowMenuItem onSelect={() => update.mutate({ id: a.id, status: 'ACTIVE' })}>
                                <RotateCcw /> Reactivate
                              </RowMenuItem>
                            ) : (
                              <RowMenuItem danger onSelect={() => update.mutate({ id: a.id, status: 'SUSPENDED' })}>
                                <Ban /> Suspend
                              </RowMenuItem>
                            )}
                            <RowMenuItem danger onSelect={() => setRemoving(a)}>
                              <Trash2 /> Remove
                            </RowMenuItem>
                          </>
                        )}
                      </>
                    )}
                  </RowMenu>
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      </ListPage>

      {adding ? <AddAdminDialog mode={adding} roles={roles} onClose={() => setAdding(null)} /> : null}
      {changing ? <ChangeRoleDialog admin={changing} roles={roles} onClose={() => setChanging(null)} /> : null}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Remove ${removing ? displayText(removing.name) : 'this admin'}?`}
        description="They lose the admin console at once. Their own account and store are not touched, and you can restore them."
        confirmLabel="Remove admin"
        tone="danger"
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate({ id: removing.id, restore: false }, { onSettled: () => setRemoving(null) })}
      />
    </>
  );
}

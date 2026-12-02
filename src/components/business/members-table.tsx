'use client';

/**
 * A business's people (Callvcal's TenantMembersTab). Two states sit side by side on purpose: in this
 * business, and the account itself; either can keep somebody out. Changing one here never touches
 * their account or any other business.
 */

import * as React from 'react';
import { Lock, RotateCcw, Unlock, UserCog, UserMinus } from 'lucide-react';
import { FilterBar } from '@/components/frame/filter-bar';
import { Pagination } from '@/components/frame/pagination';
import { Avatar } from '@/components/shell/avatar';
import { RecordLink } from '@/components/shell/record-link';
import { useShell } from '@/components/shell/shell-context';
import { AccountStatusBadge } from '@/components/users/cells';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { RowMenu, RowMenuItem, RowMenuSeparator } from '@/components/ui/menu';
import { Segmented } from '@/components/ui/segmented';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import type { Member, Members } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { displayText, formatDate, formatPhone, relativeTime } from '@/lib/format';
import { useChangeMember, useMembers } from '@/lib/hooks/business-management';
import { useListState } from '@/lib/hooks/list-state';

function MemberStatusBadge({ status }: { status: Member['status'] }) {
  if (status === 'ACTIVE') return <Badge tone="success">Active</Badge>;
  if (status === 'SUSPENDED') return <Badge tone="warning">Blocked here</Badge>;
  return <Badge tone="neutral">Removed</Badge>;
}

export function MembersTable({ businessId, closed }: { businessId: string; closed: boolean }) {
  const list = useListState();
  const [removed, setRemoved] = React.useState<'current' | 'removed'>('current');
  const query = useMembers(businessId, { q: list.q, removed: removed === 'removed', page: list.page, limit: list.limit });
  const change = useChangeMember(businessId);
  const [roleOf, setRoleOf] = React.useState<Member | null>(null);
  const [removing, setRemoving] = React.useState<Member | null>(null);
  const d = query.data;
  const rows = d?.items ?? [];
  const act = (m: Member, action: 'BLOCK' | 'UNBLOCK' | 'REMOVE' | 'RESTORE') => change.mutate({ staffId: m.id, change: { action } });

  return (
    <Card className="overflow-hidden">
      <FilterBar
        search={{ value: list.search, onChange: list.setSearch, placeholder: 'Search members…', label: 'Search members' }}
        beside={
          <Segmented
            aria-label="Members"
            value={removed}
            onChange={list.refilter(setRemoved)}
            options={[
              { value: 'current', label: 'Current' },
              { value: 'removed', label: 'Removed' },
            ]}
          />
        }
      />
      {query.isLoading ? (
        <LoadingState label="Loading members…" />
      ) : query.isError ? (
        <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title={list.q ? `No members match “${list.q}”` : removed === 'removed' ? 'Nobody was removed' : 'No members'} />
      ) : (
        <>
          <Table>
            <THead>
              <tr>
                <TH>Member</TH>
                <TH>Role</TH>
                <TH>In this business</TH>
                <TH>Account</TH>
                <TH className="hidden lg:table-cell">Last sign-in</TH>
                <TH className="hidden lg:table-cell">Joined</TH>
                <TH className="w-12" align="right">
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </THead>
            <tbody>
              {rows.map((m) => (
                <TR key={m.id}>
                  <TD className="max-w-64">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={m.name} className="size-8 text-[11px]" />
                      <div className="min-w-0">
                        <p className="truncate font-bold">
                          {m.userId ? (
                            <RecordLink href={`/users/${m.userId}`}>
                              {displayText(m.name)}
                            </RecordLink>
                          ) : (
                            displayText(m.name)
                          )}
                          {m.isAdmin ? <span className="ml-1.5 text-[10px] font-bold uppercase text-primary">Eatinsta admin</span> : null}
                        </p>
                        <p className="truncate text-[11px] text-fg-muted">{m.email ? displayText(m.email) : formatPhone(m.phone)}</p>
                      </div>
                    </div>
                  </TD>
                  <TD>
                    {m.roles.length === 0 ? (
                      <span className="text-fg-muted">No role</span>
                    ) : (
                      m.roles.map((r) => (
                        <p key={`${r.id}${r.outlet ?? ''}`} className={m.isOwner && r.name === 'Owner' ? 'font-bold text-primary' : undefined}>
                          {displayText(r.name)}
                          {r.outlet ? <span className="text-[11px] text-fg-muted"> at {displayText(r.outlet)}</span> : null}
                        </p>
                      ))
                    )}
                  </TD>
                  <TD>
                    <MemberStatusBadge status={m.status} />
                  </TD>
                  <TD>{m.accountStatus === 'NONE' ? <span className="text-fg-muted">PIN only</span> : <AccountStatusBadge status={m.accountStatus} />}</TD>
                  <TD className="hidden whitespace-nowrap text-[12px] text-fg-muted lg:table-cell">{m.lastLoginAt ? relativeTime(m.lastLoginAt) : 'Never'}</TD>
                  <TD className="hidden whitespace-nowrap text-[12px] text-fg-muted lg:table-cell">{formatDate(m.joinedAt)}</TD>
                  <TD align="right">
                    {closed ? null : (
                      <RowMenu label={`Actions for ${displayText(m.name)}`}>
                        {m.status === 'LEFT' ? (
                          <RowMenuItem onSelect={() => act(m, 'RESTORE')}>
                            <RotateCcw /> Restore to business
                          </RowMenuItem>
                        ) : (
                          <>
                            <RowMenuItem onSelect={() => setRoleOf(m)}>
                              <UserCog /> Change role
                            </RowMenuItem>
                            <RowMenuSeparator />
                            {m.status === 'SUSPENDED' ? (
                              <RowMenuItem onSelect={() => act(m, 'UNBLOCK')}>
                                <Unlock /> Unblock here
                              </RowMenuItem>
                            ) : (
                              <RowMenuItem danger onSelect={() => act(m, 'BLOCK')}>
                                <Lock /> Block here
                              </RowMenuItem>
                            )}
                            <RowMenuItem danger onSelect={() => setRemoving(m)}>
                              <UserMinus /> Remove from business
                            </RowMenuItem>
                          </>
                        )}
                      </RowMenu>
                    )}
                  </TD>
                </TR>
              ))}
            </tbody>
          </Table>
          <Pagination {...list.pagination(d?.total ?? 0)} />
        </>
      )}

      {roleOf && d ? (
        <MemberRoleDialog
          member={roleOf}
          roles={d.roles}
          loading={change.isPending}
          onClose={() => setRoleOf(null)}
          onSave={(roleId) => change.mutate({ staffId: roleOf.id, change: { roleId } }, { onSuccess: () => setRoleOf(null) })}
        />
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Remove ${removing ? displayText(removing.name) : 'this member'}?`}
        description="They lose this business at once. Their account and their other businesses are not touched, and you can restore them."
        confirmLabel="Remove member"
        tone="danger"
        loading={change.isPending}
        onConfirm={() => removing && change.mutate({ staffId: removing.id, change: { action: 'REMOVE' } }, { onSettled: () => setRemoving(null) })}
      />
    </Card>
  );
}

function MemberRoleDialog({
  member,
  roles,
  loading,
  onClose,
  onSave,
}: {
  member: Member;
  roles: Members['roles'];
  loading: boolean;
  onClose: () => void;
  onSave: (roleId: string) => void;
}) {
  // Only a Super Admin makes an owner; the server refuses it too.
  const isSuper = useShell()?.me.role.isSuperAdmin ?? false;
  const current = member.roles[0]?.id ?? '';
  const [roleId, setRoleId] = React.useState(current);
  const toOwner = roles.find((r) => r.id === roleId)?.isOwner ?? false;
  const atOutlets = member.roles.some((r) => r.outlet);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow={displayText(member.name)} title="Change role">
        <Field
          label="Role"
          htmlFor="member-role"
          hint={toOwner ? 'An owner can do everything in this business, including its money.' : atOutlets ? 'This replaces their roles at single outlets.' : 'At every outlet.'}
        >
          <Select
            id="member-role"
            value={roleId}
            onValueChange={setRoleId}
            options={roles.map((r) => ({ value: r.id, label: r.name, disabled: r.isOwner && !isSuper && !member.isOwner }))}
          />
        </Field>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant="primary" loading={loading} disabled={!roleId || (roleId === current && !atOutlets)} onClick={() => onSave(roleId)}>
            Save role
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

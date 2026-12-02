'use client';

// One account (Callvcal's UserDetailPage). How a person signs in (phone, email, password) is shown and
// never edited: changing one would hand the account to somebody else.

import * as React from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Ban, Building2, LogOut, MonitorSmartphone, Pencil, RotateCcw, Smartphone, Trash2, UserCog } from 'lucide-react';
import { ActivityList } from '@/components/admin/activity-list';
import { BusinessStatusBadge } from '@/components/business/cells';
import { DetailPage, Facts, SectionCard } from '@/components/frame/detail-page';
import { MetricBand, MetricCard } from '@/components/frame/metric-card';
import { RecordLink } from '@/components/shell/record-link';
import { useShell } from '@/components/shell/shell-context';
import { AccountStatusBadge, loginText, signInText } from '@/components/users/cells';
import { UserStatusDialog, type UserDialog } from '@/components/users/status-dialogs';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { EmptyState, LoadingState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import type { BusinessStatus, UserDetail } from '@/lib/api/types';
import { deviceText, displayText, formatCount, formatDate, formatDateTime, formatPhone, relativeTime } from '@/lib/format';
import { useRenameUser, useUser, useUserStatus } from '@/lib/hooks/business-management';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'businesses', label: 'Businesses' },
  { id: 'phones', label: 'Phones' },
  { id: 'sessions', label: 'Sessions' },
  { id: 'activity', label: 'Activity' },
] as const;

export default function UserPage() {
  return (
    <React.Suspense fallback={<LoadingState label="Loading the user…" />}>
      <UserView />
    </React.Suspense>
  );
}

function UserView() {
  const { id } = useParams<{ id: string }>();
  const wanted = useSearchParams().get('tab');
  const tab = TABS.find((t) => t.id === wanted)?.id ?? 'overview';
  const query = useUser(id);
  const u = query.data;
  const change = useUserStatus();
  const [dialog, setDialog] = React.useState<UserDialog | null>(null);
  const [renaming, setRenaming] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const mayTeam = useShell()?.me.permissions.includes('team') ?? false;

  return (
    <DetailPage
      title={u ? displayText(u.name) : 'User'}
      subtitle={u ? loginText(u) : undefined}
      query={query}
      loadingLabel="Loading the user…"
      tabs={{
        label: 'User',
        links: TABS.map((t) => ({ href: t.id === 'overview' ? `/users/${id}` : `/users/${id}?tab=${t.id}`, label: t.label, active: t.id === tab })),
      }}
      actions={
        !u ? null : u.isAdmin ? (
          mayTeam ? (
            <Link href="/admin-users" className={buttonVariants()}>
              <UserCog /> Manage in Admin User
            </Link>
          ) : null
        ) : u.status === 'DELETED' ? (
          <Button variant="primary" loading={change.isPending} onClick={() => change.mutate({ id, change: 'RESTORE' })}>
            <RotateCcw /> Restore user
          </Button>
        ) : (
          <>
            <Button onClick={() => setRenaming(true)}>
              <Pencil /> Edit name
            </Button>
            {u.status === 'ACTIVE' ? (
              <>
                <Button onClick={() => setSigningOut(true)}>
                  <LogOut /> Sign out everywhere
                </Button>
                <Button onClick={() => setDialog({ change: 'BLOCK', user: u })}>
                  <Ban /> Block
                </Button>
              </>
            ) : (
              <Button variant="primary" loading={change.isPending} onClick={() => change.mutate({ id, change: 'UNBLOCK' })}>
                <RotateCcw /> Unblock
              </Button>
            )}
            <Button variant="danger" onClick={() => setDialog({ change: 'DELETE', user: u })}>
              <Trash2 /> Delete
            </Button>
          </>
        )
      }
    >
      {u ? (
        <>
          {tab === 'overview' ? <Overview user={u} /> : null}
          {tab === 'businesses' ? <Businesses user={u} /> : null}
          {tab === 'phones' ? <Phones user={u} /> : null}
          {tab === 'sessions' ? <Sessions user={u} /> : null}
          {tab === 'activity' ? <ActivityList items={u.activity} empty="What admins do to this account shows here." /> : null}
          {dialog ? <UserStatusDialog dialog={dialog} onClose={() => setDialog(null)} /> : null}
          {renaming ? <RenameDialog user={u} onClose={() => setRenaming(false)} /> : null}
          <ConfirmDialog
            open={signingOut}
            onOpenChange={setSigningOut}
            title={`Sign ${displayText(u.name)} out everywhere?`}
            description="Every web and Insights session ends. They can sign in again. The app on their phone is not affected."
            confirmLabel="Sign out everywhere"
            loading={change.isPending}
            onConfirm={() => change.mutate({ id, change: 'SIGN_OUT' }, { onSettled: () => setSigningOut(false) })}
          />
        </>
      ) : null}
    </DetailPage>
  );
}

function Overview({ user: u }: { user: UserDetail }) {
  return (
    <>
      <MetricBand columns={3}>
        <MetricCard icon={Building2} label="Businesses" value={formatCount(u.businesses.length)} />
        <MetricCard icon={Smartphone} tone="info" label="App installs" value={formatCount(u.installs)} hint="Phones verified as this person" />
        <MetricCard icon={MonitorSmartphone} tone="neutral" label="Live sessions" value={formatCount(u.sessions.length)} hint={u.lastLoginAt ? `Signed in ${relativeTime(u.lastLoginAt)}` : 'Never signed in'} />
      </MetricBand>
      <SectionCard title="This account">
        <Facts
          rows={[
            {
              label: 'Status',
              value: (
                <span className="inline-flex flex-wrap items-center gap-2">
                  <AccountStatusBadge status={u.status} />
                  {u.statusChangedAt ? (
                    <span className="text-xs text-fg-muted">
                      {formatDateTime(u.statusChangedAt)} by {displayText(u.statusChangedBy)}
                      {u.statusReason ? ` · ${displayText(u.statusReason)}` : ''}
                    </span>
                  ) : null}
                </span>
              ),
            },
            { label: 'Name', value: displayText(u.name) },
            { label: 'Mobile', value: formatPhone(u.phone), hint: u.phone ? 'signs in with it' : undefined },
            { label: 'Email', value: displayText(u.email) },
            { label: 'Signs in with', value: signInText(u.signsInWith) },
            { label: 'Eatinsta admin', value: u.isAdmin ? 'Yes' : 'No' },
            { label: 'Last sign-in', value: formatDateTime(u.lastLoginAt) },
            { label: 'Since', value: formatDateTime(u.createdAt) },
            { label: 'User ID', value: <span className="font-mono text-xs">{u.id}</span> },
          ]}
        />
      </SectionCard>
    </>
  );
}

const MEMBERSHIP: Record<string, { label: string; tone: 'success' | 'warning' | 'neutral' }> = {
  ACTIVE: { label: 'Active', tone: 'success' },
  SUSPENDED: { label: 'Blocked here', tone: 'warning' },
  LEFT: { label: 'Removed', tone: 'neutral' },
};

function Businesses({ user: u }: { user: UserDetail }) {
  return (
    <SectionCard title="Businesses" flush>
      {u.memberships.length === 0 ? (
        <EmptyState title="No businesses" description="This account is a member of no business." />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Business</TH>
              <TH>Role</TH>
              <TH>Membership</TH>
              <TH>Business status</TH>
              <TH>Joined</TH>
            </tr>
          </THead>
          <tbody>
            {u.memberships.map((m) => {
              const state = MEMBERSHIP[m.status] ?? { label: m.status, tone: 'neutral' as const };
              return (
                <TR key={m.tenantId}>
                  <TD>
                    <RecordLink href={`/businesses/${m.tenantId}`} className="font-semibold">
                      {displayText(m.tenantName)}
                    </RecordLink>
                  </TD>
                  <TD>{m.roles.map((r) => displayText(r)).join(', ') || '—'}</TD>
                  <TD>
                    <Badge tone={state.tone}>{state.label}</Badge>
                  </TD>
                  <TD>
                    <BusinessStatusBadge status={m.tenantStatus as BusinessStatus} />
                  </TD>
                  <TD className="whitespace-nowrap text-[12px] text-fg-muted">{formatDate(m.joinedAt)}</TD>
                </TR>
              );
            })}
          </tbody>
        </Table>
      )}
    </SectionCard>
  );
}

function Phones({ user: u }: { user: UserDetail }) {
  return (
    <SectionCard title="Phones" flush>
      {u.installList.length === 0 ? (
        <EmptyState title="No phones" description="A phone appears here once its owner verifies as this person." />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Store</TH>
              <TH>Phone</TH>
              <TH>Version</TH>
              <TH>Last check-in</TH>
            </tr>
          </THead>
          <tbody>
            {u.installList.map((i) => (
              <TR key={i.id}>
                <TD>
                  <RecordLink href={`/installs/${i.id}`} className="font-semibold">
                    {i.storeName ? displayText(i.storeName) : `Install ${i.id.slice(0, 8)}`}
                  </RecordLink>
                </TD>
                <TD>{displayText(i.deviceModel)}</TD>
                <TD className="tabular text-fg-muted">{displayText(i.appVersion)}</TD>
                <TD className="whitespace-nowrap text-[12px] text-fg-muted">{relativeTime(i.lastCheckInAt)}</TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
    </SectionCard>
  );
}

function Sessions({ user: u }: { user: UserDetail }) {
  return (
    <SectionCard title="Sessions" flush>
      {u.sessions.length === 0 ? (
        <EmptyState title="Not signed in" description="Web and Insights sessions show here while they last." />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Device</TH>
              <TH>IP</TH>
              <TH>Signed in</TH>
              <TH>Ends</TH>
            </tr>
          </THead>
          <tbody>
            {u.sessions.map((s) => (
              <TR key={s.id}>
                <TD className="font-semibold" title={displayText(s.device)}>
                  {deviceText(s.device)}
                </TD>
                <TD className="font-mono text-[11.5px] text-fg-muted">{s.ipAddress ?? '—'}</TD>
                <TD className="whitespace-nowrap text-[12px] text-fg-muted">{formatDateTime(s.createdAt)}</TD>
                <TD className="whitespace-nowrap text-[12px] text-fg-muted">{formatDateTime(s.expiresAt)}</TD>
              </TR>
            ))}
          </tbody>
        </Table>
      )}
    </SectionCard>
  );
}

function RenameDialog({ user, onClose }: { user: UserDetail; onClose: () => void }) {
  const rename = useRenameUser();
  const [name, setName] = React.useState(user.name);
  const ready = name.trim() !== '' && name.trim() !== user.name;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow={displayText(user.name)} title="Edit name">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (ready) rename.mutate({ id: user.id, name: name.trim() }, { onSuccess: onClose });
          }}
        >
          <Field label="Name" htmlFor="user-name" required hint="Their mobile, email and password are how they sign in, and cannot be changed here.">
            <Input id="user-name" autoFocus value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" onClick={onClose} disabled={rename.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!ready} loading={rename.isPending}>
              Save name
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

'use client';

// A person's businesses, each with its own activation key and plan (pos-backend D81), and the key that
// waits for the one they set up next, when they have one.

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, Plus } from 'lucide-react';
import { BusinessRefCell, BusinessStatusBadge, KindBadge } from '@/components/business/cells';
import { CreateBusinessDrawer } from '@/components/business/create-business-drawer';
import { Facts, SectionCard } from '@/components/frame/detail-page';
import { KeyShareCard } from '@/components/keys/key-share-card';
import { ReplaceKeyDialog } from '@/components/keys/replace-key-dialog';
import { RecordLink } from '@/components/shell/record-link';
import { useShell } from '@/components/shell/shell-context';
import { KeyStatusBadge } from '@/components/status/badges';
import { PlanText } from '@/components/subscriptions/plan-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import type { ShownKey, UserDetail } from '@/lib/api/types';
import { displayText, formatDate, formatDateTime } from '@/lib/format';
import { useReplaceKey } from '@/lib/hooks/business-management';

const MEMBERSHIP: Record<UserDetail['businessList'][number]['membership'], { label: string; tone: 'success' | 'warning' | 'neutral' }> = {
  ACTIVE: { label: 'Active', tone: 'success' },
  SUSPENDED: { label: 'Blocked here', tone: 'warning' },
  LEFT: { label: 'Removed', tone: 'neutral' },
};

export function BusinessesTab({ user: u }: { user: UserDetail }) {
  const router = useRouter();
  const [creating, setCreating] = React.useState(false);
  const permissions = useShell()?.me.permissions;
  const mayKeys = permissions?.includes('keys') ?? true;
  const mayCreate = u.status === 'ACTIVE' && mayKeys && (permissions?.includes('businesses') ?? true);
  return (
    <>
      <SectionCard
        title="Businesses"
        flush
        actions={
          mayCreate ? (
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Plus /> Create business
            </Button>
          ) : null
        }
      >
        {u.businessList.length === 0 ? (
          <EmptyState title="No businesses" description="A business appears here once they set one up in the app or join one on the web, or when you create one." />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Business</TH>
                <TH className="hidden 2xl:table-cell">Made in</TH>
                <TH>Activation key</TH>
                <TH>Plan</TH>
                <TH className="hidden lg:table-cell">Role</TH>
                <TH className="hidden xl:table-cell">Membership</TH>
                <TH>Business status</TH>
                <TH className="hidden xl:table-cell">Since</TH>
              </tr>
            </THead>
            <tbody>
              {u.businessList.map((b) => {
                const state = MEMBERSHIP[b.membership];
                return (
                  <TR key={b.id}>
                    <TD className="max-w-64">
                      <BusinessRefCell business={b} />
                    </TD>
                    <TD className="hidden 2xl:table-cell">
                      <KindBadge kind={b.kind} />
                    </TD>
                    <TD className="whitespace-nowrap">
                      {b.key ? (
                        <RecordLink href={`/businesses/${b.id}?tab=key`} className="font-mono text-[12px]">
                          {b.key.shortName}
                        </RecordLink>
                      ) : (
                        '—'
                      )}
                    </TD>
                    <TD>{b.plan ? <PlanText plan={b.plan} /> : '—'}</TD>
                    <TD className="hidden lg:table-cell">{b.roles.map((r) => displayText(r)).join(', ') || '—'}</TD>
                    <TD className="hidden xl:table-cell">
                      <Badge tone={state.tone}>{state.label}</Badge>
                    </TD>
                    <TD>
                      <BusinessStatusBadge status={b.status} notStarted={b.notStarted} />
                    </TD>
                    <TD className="hidden whitespace-nowrap text-[12px] text-fg-muted xl:table-cell">{formatDate(b.since)}</TD>
                  </TR>
                );
              })}
            </tbody>
          </Table>
        )}
      </SectionCard>
      {u.waitingKey ? <WaitingKey user={u} waiting={u.waitingKey} mayReplace={mayKeys && u.status !== 'DELETED'} /> : null}
      {creating ? <CreateBusinessDrawer owner={u} onClose={() => setCreating(false)} onCreated={(id) => router.push(`/businesses/${id}?tab=key`)} /> : null}
    </>
  );
}

/** The key Add user made, or that they got before setting up a store: the first business they start with it keeps it. */
function WaitingKey({ user: u, waiting, mayReplace }: { user: UserDetail; waiting: ShownKey; mayReplace: boolean }) {
  const [replacing, setReplacing] = React.useState(false);
  const replace = useReplaceKey(u.id);
  return (
    <>
      <SectionCard
        title="Key for their next business"
        actions={
          mayReplace ? (
            <Button size="sm" onClick={() => setReplacing(true)}>
              <KeyRound /> Replace key
            </Button>
          ) : null
        }
      >
        <Facts
          rows={[
            {
              label: 'Key',
              value: (
                <RecordLink href={`/keys/${waiting.id}`} className="font-mono">
                  {waiting.shortName}
                </RecordLink>
              ),
            },
            { label: 'Status', value: <KeyStatusBadge status={waiting.status} />, hint: 'the store they set up with it keeps it' },
            ...(u.waitingPlan ? [{ label: 'Plan', value: <PlanText plan={u.waitingPlan} /> }] : []),
            { label: 'Made', value: formatDateTime(waiting.createdAt) },
          ]}
        />
      </SectionCard>
      {waiting.token ? (
        <KeyShareCard keyDetail={{ ...waiting, token: waiting.token }} />
      ) : (
        <SectionCard title="Share this key" flush>
          <EmptyState title="Key text is hidden" description="Your admin role does not include Activation keys." />
        </SectionCard>
      )}
      {replacing ? (
        <ReplaceKeyDialog
          eyebrow={displayText(u.name)}
          shortName={waiting.shortName}
          replace={replace}
          onClose={() => setReplacing(false)}
        />
      ) : null}
    </>
  );
}

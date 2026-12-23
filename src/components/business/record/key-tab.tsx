'use client';

// An app business's activation key (pos-backend D81): share it, replace it, switch it off and on, and see
// the ones it had before. "Deactivate key" is Suspend under the key's own name, one switch, so a business
// and its key can never disagree.

import * as React from 'react';
import { Ban, KeyRound, RotateCcw, Undo2 } from 'lucide-react';
import type { BusinessDialog } from '@/components/business/status-dialogs';
import { Facts, SectionCard } from '@/components/frame/detail-page';
import { KeyShareCard } from '@/components/keys/key-share-card';
import { ReplaceKeyDialog } from '@/components/keys/replace-key-dialog';
import { RecordLink } from '@/components/shell/record-link';
import { useShell } from '@/components/shell/shell-context';
import { KeyStatusBadge } from '@/components/status/badges';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm';
import { EmptyState } from '@/components/ui/states';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import type { BusinessDetail, KeySummary, ShownKey } from '@/lib/api/types';
import { businessName, isHeld } from '@/lib/business';
import { displayText, formatCount, formatDate, formatDateTime, relativeTime } from '@/lib/format';
import { useBringKeyBack, useBusinessStatus, useReplaceBusinessKey } from '@/lib/hooks/business-management';

export function KeyTab({ business: b, onAsk }: { business: BusinessDetail; onAsk: (dialog: BusinessDialog) => void }) {
  const mayKeys = useShell()?.me.permissions.includes('keys') ?? true;
  const [replacing, setReplacing] = React.useState(false);
  const replace = useReplaceBusinessKey(b.id);
  const ask = mayKeys ? () => setReplacing(true) : null;
  return (
    <>
      {b.key ? (
        <>
          <Share business={b} ownKey={b.key} />
          <ThisKey business={b} ownKey={b.key} onReplace={ask} onDeactivate={() => onAsk({ change: 'SUSPEND', business: b, ofKey: true })} />
          {b.keyMovedTo ? <PaidBefore business={b} moved={b.keyMovedTo} mayMove={mayKeys} /> : null}
        </>
      ) : (
        <NoKey business={b} onMake={ask} />
      )}
      {b.earlierKeys.length > 0 ? <EarlierKeys keys={b.earlierKeys} /> : null}
      {replacing ? <ReplaceKeyDialog eyebrow={businessName(b)} shortName={b.key?.shortName ?? null} replace={replace} onClose={() => setReplacing(false)} /> : null}
    </>
  );
}

function Share({ business: b, ownKey }: { business: BusinessDetail; ownKey: ShownKey }) {
  if (!isHeld(b) && ownKey.token) return <KeyShareCard keyDetail={{ ...ownKey, token: ownKey.token }} />;
  return (
    <SectionCard title="Share this key" flush>
      {isHeld(b) ? (
        <EmptyState title="A deactivated key is not shared" description="No phone can be set up with it until the business is open again." />
      ) : (
        <EmptyState title="Key text is hidden" description="Your admin role does not include Activation keys." />
      )}
    </SectionCard>
  );
}

function ThisKey({
  business: b,
  ownKey: k,
  onReplace,
  onDeactivate,
}: {
  business: BusinessDetail;
  ownKey: ShownKey;
  /** Null for a role that may not make keys. */
  onReplace: (() => void) | null;
  onDeactivate: () => void;
}) {
  const status = useBusinessStatus();
  return (
    <SectionCard
      title="This key"
      actions={
        <>
          {onReplace ? (
            <Button size="sm" onClick={onReplace}>
              <KeyRound /> Replace key
            </Button>
          ) : null}
          {/* A closed business is opened again with Restore, at the top of its page. */}
          {b.status === 'CLOSED' ? null : isHeld(b) ? (
            <Button size="sm" variant="primary" loading={status.isPending} onClick={() => status.mutate({ id: b.id, change: 'REACTIVATE' })}>
              <RotateCcw /> Activate key
            </Button>
          ) : (
            <Button size="sm" onClick={onDeactivate}>
              <Ban /> Deactivate key
            </Button>
          )}
        </>
      }
    >
      <Facts
        rows={[
          {
            label: 'Key',
            value: (
              <RecordLink href={`/keys/${k.id}`} className="font-mono">
                {k.shortName}
              </RecordLink>
            ),
          },
          { label: 'Status', value: <KeyStatusBadge status={k.status} deactivated={isHeld(b)} /> },
          { label: 'Installs', value: formatCount(k.installCount) },
          { label: 'Last check-in', value: relativeTime(k.lastCheckInAt) },
          { label: 'Made', value: formatDateTime(k.createdAt) },
          { label: 'Note', value: displayText(k.note) },
        ]}
      />
    </SectionCard>
  );
}

type Moved = NonNullable<BusinessDetail['keyMovedTo']>;

/** "Nila Express on 12 Dec 2026": the business its key went to. */
function MovedTo({ moved }: { moved: Moved }) {
  return (
    <>
      <RecordLink href={`/businesses/${moved.id}`}>{businessName(moved)}</RecordLink>
      {moved.at ? ` on ${formatDate(moved.at)}` : ''}
    </>
  );
}

/** Brings the key back, or only what was paid, once our admin has read what that does (`children`). */
function BringBack({ business: b, what, children }: { business: BusinessDetail; what: 'key' | 'payment'; children: React.ReactNode }) {
  const [asking, setAsking] = React.useState(false);
  const back = useBringKeyBack(b.id, what);
  return (
    <>
      <Button variant="primary" onClick={() => setAsking(true)}>
        <Undo2 /> Bring back
      </Button>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={`Bring the ${what} back?`}
        description={<div className="space-y-2">{children}</div>}
        confirmLabel="Bring back"
        loading={back.isPending}
        onConfirm={() => back.mutate(undefined, { onSuccess: () => setAsking(false) })}
      />
    </>
  );
}

/** It has a new key since its old one moved: what was paid for it until then is still with the other business. */
function PaidBefore({ business: b, moved, mayMove }: { business: BusinessDetail; moved: Moved; mayMove: boolean }) {
  return (
    <SectionCard
      title="Paid before its key moved"
      actions={
        mayMove ? (
          <BringBack business={b} what="payment">
            <p>What was paid for {businessName(b)} before its key moved comes back to it. Both keep the key they have.</p>
            <p>{businessName(moved)} is left with what was paid for it since.</p>
          </BringBack>
        ) : null
      }
    >
      <p className="text-sm text-fg">
        Its earlier key moved to <MovedTo moved={moved} />, and what was paid for this business is still there.
      </p>
    </SectionCard>
  );
}

/** Why a business has no key, for one whose key did not move to another. */
function noKeyText(b: BusinessDetail): { title: string; description: string } {
  const last = b.activationKey;
  if (!last) return { title: 'No key of its own', description: 'Make one to share with its owner.' };
  if (last.status === 'REVOKED') {
    return { title: 'Its key was stopped', description: `The key ${last.shortName} no longer works, so nothing reaches us from its phones. Billing on them goes on. A new key opens it again.` };
  }
  return { title: 'No key of its own', description: `Its phone uses the key ${last.shortName}. With a key of its own it can be deactivated without touching any other business.` };
}

function NoKey({ business: b, onMake }: { business: BusinessDetail; onMake: (() => void) | null }) {
  const moved = b.keyMovedTo;
  const make = onMake ? (
    <Button onClick={onMake}>
      <KeyRound /> Make a key
    </Button>
  ) : null;
  if (!moved) {
    return (
      <SectionCard title="Activation key" flush>
        <EmptyState {...noKeyText(b)} action={make} />
      </SectionCard>
    );
  }
  return (
    <SectionCard
      title="Activation key"
      actions={
        onMake ? (
          <>
            {make}
            <BringBack business={b} what="key">
              <p>The key comes back to {businessName(b)}, with what was paid for it before it moved.</p>
              <p>{businessName(moved)} is left without a key of its own. Its phone keeps billing; make a key for it if it is in use.</p>
            </BringBack>
          </>
        ) : null
      }
    >
      <p className="text-sm text-fg">
        Its key moved to <MovedTo moved={moved} />, with what was paid for this business.
      </p>
      <p className="mt-1.5 text-sm text-fg-muted">
        If the owner set this business up again on a new phone, that one is the shop in use now: leave the key where it is. It also moves when another store was set up with it and this one was not seen for a week. If this one is in use after all, bring the key back.
      </p>
    </SectionCard>
  );
}

function EarlierKeys({ keys }: { keys: KeySummary[] }) {
  return (
    <SectionCard title="Earlier keys" flush>
      <Table>
        <THead>
          <tr>
            <TH>Key</TH>
            <TH>Stopped</TH>
            <TH>Why</TH>
          </tr>
        </THead>
        <tbody>
          {keys.map((k) => (
            <TR key={k.id}>
              <TD className="whitespace-nowrap font-mono">
                <RecordLink href={`/keys/${k.id}`}>{k.shortName}</RecordLink>
              </TD>
              <TD className="whitespace-nowrap text-[12px] text-fg-muted">{formatDate(k.revokedAt)}</TD>
              <TD>{displayText(k.revokedReason)}</TD>
            </TR>
          ))}
        </tbody>
      </Table>
    </SectionCard>
  );
}

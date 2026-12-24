'use client';

// An app business's PIN facts. Support can open an owner PIN reset here after checking who is calling: the
// phone offers it at its next sync, for 24 hours, and closes it once used. Never a PIN or a PIN hash.

import * as React from 'react';
import { KeyRound } from 'lucide-react';
import { Facts, SectionCard } from '@/components/frame/detail-page';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm';
import { Textarea } from '@/components/ui/input';
import { Table, TD, TH, THead, TR } from '@/components/ui/table';
import type { AppBusinessPart } from '@/lib/api/types';
import { displayText, formatDateTime, relativeTime } from '@/lib/format';
import { useCancelPinReset, useOpenPinReset } from '@/lib/hooks/business-management';

export function PinsCard({ id, app: s, hasOwner }: { id: string; app: AppBusinessPart; hasOwner: boolean }) {
  const open = useOpenPinReset(id);
  const cancel = useCancelPinReset(id);
  const [asking, setAsking] = React.useState(false);
  const [reason, setReason] = React.useState('');
  const openTicket = s.pinResets.some((t) => t.open);
  return (
    <SectionCard
      title="PINs"
      actions={
        hasOwner && !openTicket ? (
          <Button size="sm" onClick={() => setAsking(true)}>
            <KeyRound /> Open owner PIN reset
          </Button>
        ) : null
      }
    >
      <Facts
        rows={[
          {
            label: 'Owner PIN',
            value: s.pin.ownerPinSet ? <Badge tone="success">Set</Badge> : <Badge tone="warning">Not set</Badge>,
            hint: 'never the PIN itself',
          },
          { label: 'Staff with a PIN', value: <span className="tabular">{s.pin.staffWithPin}</span> },
          { label: 'Locked out now', value: <span className="tabular">{s.pin.lockouts}</span> },
        ]}
      />
      {s.pinResets.length > 0 ? (
        <Table className="mt-4">
          <THead>
            <tr>
              <TH>PIN reset</TH>
              <TH>State</TH>
              <TH className="hidden md:table-cell">Reason</TH>
              <TH align="right">
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <tbody>
            {s.pinResets.map((t) => (
              <TR key={t.id}>
                <TD className="whitespace-nowrap text-fg-muted">{formatDateTime(t.createdAt)}</TD>
                <TD>
                  {t.open ? (
                    <Badge tone="info">Open until {formatDateTime(t.expiresAt)}</Badge>
                  ) : t.usedAt ? (
                    <Badge tone="success">Used {relativeTime(t.usedAt)}</Badge>
                  ) : t.cancelledAt ? (
                    <Badge tone="neutral">Cancelled</Badge>
                  ) : (
                    <Badge tone="neutral">Expired</Badge>
                  )}
                </TD>
                <TD className="hidden max-w-72 truncate md:table-cell">{displayText(t.reason)}</TD>
                <TD align="right">
                  {t.open ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={cancel.isPending}
                      onClick={() => cancel.mutate(t.id)}
                    >
                      Cancel
                    </Button>
                  ) : null}
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      ) : null}
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="Open an owner PIN reset?"
        description={
          <div className="space-y-3">
            <p>
              Only after you have checked that the caller is this business&apos;s owner. The phone offers
              &ldquo;Use the reset from support&rdquo; on its sign-in screen after its next sync. It lasts 24
              hours and closes once used.
            </p>
            <Textarea
              placeholder="How you checked who is calling (kept in the audit log)"
              value={reason}
              maxLength={200}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        }
        confirmLabel="Open PIN reset"
        loading={open.isPending}
        onConfirm={() =>
          open.mutate(reason.trim(), {
            onSuccess: () => {
              setAsking(false);
              setReason('');
            },
          })
        }
      />
    </SectionCard>
  );
}

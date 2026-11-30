'use client';

/**
 * "Revoke": pos-business's ConfirmDialog (danger), with an optional reason.
 * The list's row menu and the key's page both open this one dialog.
 *
 * Revoking never locks billing: the restaurant's phone keeps working and is
 * told at its next check-in; a new install, a key change or a registration
 * with this key is refused from now on.
 */

import * as React from 'react';
import { ConfirmDialog } from '@/components/ui/confirm';
import { Input } from '@/components/ui/input';
import { useRevokeKey } from '@/lib/hooks/keys';

export function RevokeKeyDialog({
  target,
  onClose,
}: {
  target: { id: string; shortName: string } | null;
  onClose: () => void;
}) {
  const revoke = useRevokeKey();
  const [reason, setReason] = React.useState('');

  return (
    <ConfirmDialog
      open={target !== null}
      onOpenChange={(o) => {
        if (!o) {
          setReason('');
          onClose();
        }
      }}
      title={`Revoke ${target?.shortName ?? 'this key'}?`}
      description={
        <>
          Billing keeps working on the restaurant&rsquo;s phone; it is told at its next check-in. No new install can use
          this key. This cannot be undone.
          {/* Phrasing content only: the description is a <p>. */}
          <label className="mt-4 block" htmlFor="revoke-reason">
            <span className="mb-1.5 block text-sm font-medium text-fg">Reason (optional)</span>
            <Input
              id="revoke-reason"
              value={reason}
              maxLength={200}
              placeholder="Restaurant closed"
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
        </>
      }
      confirmLabel="Revoke key"
      tone="danger"
      loading={revoke.isPending}
      onConfirm={() => {
        if (!target) return;
        const trimmed = reason.trim();
        revoke.mutate(
          { id: target.id, reason: trimmed || undefined },
          {
            onSuccess: () => {
              setReason('');
              onClose();
            },
          },
        );
      }}
    />
  );
}

'use client';

// Admin Settings → Security: this admin's own passkeys (pos-backend D93). Shown only to the accounts the server
// allows. Adding one asks for the emailed code first (or a passkey already there), as any protected change does.

import * as React from 'react';
import { KeyRound, Plus, Trash2 } from 'lucide-react';
import { Panel } from '@/components/admin/panel';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm';
import { ErrorState } from '@/components/ui/states';
import type { Passkey } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { formatDate, relativeTime } from '@/lib/format';
import { useAddPasskey, usePasskeys, useRemovePasskey } from '@/lib/hooks/admin-management';
import { usePasskeySupport } from '@/lib/passkey';

export function PasskeysPanel() {
  const query = usePasskeys();
  const supported = usePasskeySupport();
  const add = useAddPasskey();
  const remove = useRemovePasskey();
  const [removing, setRemoving] = React.useState<Passkey | null>(null);

  if (!query.isError && !query.data?.allowed) return null;
  const passkeys = query.data?.passkeys ?? [];

  return (
    <Panel
      icon={KeyRound}
      title="Passkeys"
      subtitle="Sign in and confirm protected changes with your fingerprint, face or device PIN, instead of an emailed code."
    >
      {query.isError ? (
        <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <>
          {passkeys.length > 0 ? (
            <ul className="divide-y divide-border rounded-[12px] border border-border">
              {passkeys.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-fg">{p.name}</p>
                    <p className="text-[12px] text-fg-muted">
                      Added {formatDate(p.createdAt)} · {p.lastUsedAt ? `last used ${relativeTime(p.lastUsedAt)}` : 'not used yet'}
                    </p>
                  </div>
                  <Button variant="dangerGhost" size="sm" aria-label={`Remove ${p.name}`} onClick={() => setRemoving(p)}>
                    <Trash2 /> Remove
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-fg-muted">No passkey yet. Add one on this device, after confirming with the code we email you.</p>
          )}
          <div className="mt-4 flex items-center justify-end gap-3">
            {supported ? null : <p className="text-[12px] text-fg-muted">This browser does not support passkeys.</p>}
            <Button variant="primary" disabled={!supported} loading={add.isPending} onClick={() => add.mutate()}>
              <Plus /> Add a passkey
            </Button>
          </div>
        </>
      )}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Remove this passkey?"
        description="It stops working here at once. You can still sign in with Google and confirm with an emailed code. Delete it from your device’s passwords too."
        confirmLabel="Remove"
        tone="danger"
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
      />
    </Panel>
  );
}

'use client';

// A new key in place of the one shown, or the first one for a business that has none: one dialog for a
// business's own key and for the key that waits for a user's next business. The reason goes to the audit trail.

import * as React from 'react';
import type { UseMutationResult } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { formErrors } from '@/lib/describe-error';

export function ReplaceKeyDialog({
  eyebrow,
  shortName,
  replace,
  onClose,
}: {
  /** Whose key it is. */
  eyebrow: string;
  /** The key that stops; null when there is none yet. */
  shortName: string | null;
  replace: Pick<UseMutationResult<unknown, Error, string>, 'mutate' | 'isPending'>;
  onClose: () => void;
}) {
  const [reason, setReason] = React.useState('');
  const [error, setError] = React.useState<string | undefined>();
  const ready = reason.trim().length >= 3;
  const act = shortName ? 'Replace key' : 'Make a key';
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow={eyebrow} title={act}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!ready) return;
            replace.mutate(reason.trim(), {
              onSuccess: onClose,
              onError: (err) => {
                const parts = formErrors(err, shortName ? 'Could not replace the key.' : 'Could not make a key.');
                setError(parts.fields.reason ?? parts.message ?? Object.values(parts.fields)[0]);
              },
            });
          }}
        >
          <p className="mb-4 text-sm text-fg-muted">
            {shortName
              ? `The key ${shortName} stops working on every phone. Share the new key with them; on a phone that continues with Google it arrives by itself.`
              : 'The business gets an activation key of its own, to share with its owner.'}
          </p>
          <Field label="Why" htmlFor="replace-reason" required error={error} hint="A few words a colleague can read later.">
            <Textarea id="replace-reason" autoFocus value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" onClick={onClose} disabled={replace.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant={shortName ? 'danger' : 'primary'} disabled={!ready} loading={replace.isPending}>
              {act}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

'use client';

/**
 * One dialog for every "this needs a reason" action (suspend, close, block, delete): what it does in
 * plain words, the reason that goes to the audit trail, and a tick where the effect is heavy
 * (Callvcal's ChangeStatusBody and DeleteTenantBody).
 */

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';

const MIN_REASON = 3;

export function ReasonDialog({
  eyebrow,
  title,
  children,
  placeholder,
  acknowledge,
  confirmLabel,
  loading,
  onClose,
  onConfirm,
}: {
  eyebrow: string;
  title: string;
  /** What happens. */
  children: React.ReactNode;
  placeholder: string;
  /** A sentence to tick first. */
  acknowledge?: string;
  confirmLabel: string;
  loading: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = React.useState('');
  const [ticked, setTicked] = React.useState(false);
  const ready = reason.trim().length >= MIN_REASON && (!acknowledge || ticked);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" eyebrow={eyebrow} title={title}>
        <div className="space-y-4">
          <div className="space-y-2 rounded-[14px] bg-danger-soft px-4 py-3 text-[12.5px] leading-relaxed text-danger">{children}</div>
          <Field label="Reason" htmlFor="reason" required hint="Kept in the audit trail.">
            <Textarea id="reason" autoFocus rows={3} maxLength={500} value={reason} placeholder={placeholder} onChange={(e) => setReason(e.target.value)} />
          </Field>
          {acknowledge ? (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-[10px] bg-surface-muted px-3 py-2.5 text-[12.5px] text-fg">
              <input type="checkbox" checked={ticked} onChange={(e) => setTicked(e.target.checked)} className="mt-0.5 size-3.5 accent-[var(--danger)]" />
              {acknowledge}
            </label>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button variant="danger" disabled={!ready} loading={loading} onClick={() => onConfirm(reason.trim())}>
              {confirmLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

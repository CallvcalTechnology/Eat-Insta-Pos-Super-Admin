// From pos-business ee9e134, changed for the admin: Callvcal super admin's sizes and corners (the colours are ours). Keep the rest in step.
'use client';

import * as React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Button } from './button';

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  tone = 'primary',
  loading = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  tone?: 'primary' | 'danger';
  loading?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="animate-fade fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[18px] bg-surface p-6 shadow-elev-4 outline-none">
          <Dialog.Title className="text-[18px] font-extrabold tracking-tight text-fg">{title}</Dialog.Title>
          {description ? (
            // A div, not Radix's <p>: a description may hold paragraphs or a field of its own.
            <Dialog.Description asChild>
              <div className="mt-2 text-sm text-fg-muted">{description}</div>
            </Dialog.Description>
          ) : null}
          <div className="mt-5 flex justify-end gap-3">
            <Dialog.Close asChild>
              <Button variant="secondary" size="sm">
                Cancel
              </Button>
            </Dialog.Close>
            <Button variant={tone === 'danger' ? 'danger' : 'primary'} size="sm" loading={loading} onClick={onConfirm}>
              {confirmLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

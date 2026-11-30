// From pos-business ee9e134; keep in step.
'use client';

import * as React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

/** Right-side editor panel. One column inside, grouped into FormSections —
 *  never a wide multi-column grid. */
export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  footer,
  width = 'md',
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  footer?: React.ReactNode;
  width?: 'md' | 'lg';
  children: React.ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/25 data-[state=open]:animate-in data-[state=open]:fade-in" />
        <Dialog.Content
          className={cn(
            'fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-surface shadow-xl outline-none',
            width === 'md' ? 'sm:max-w-lg' : 'sm:max-w-2xl',
          )}
        >
          <header className="flex items-start gap-3 border-b border-border px-5 py-4">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="truncate text-base font-semibold text-fg">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description asChild>
                  <div className="mt-0.5 text-xs text-fg-subtle">{description}</div>
                </Dialog.Description>
              ) : null}
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close">
                <X />
              </Button>
            </Dialog.Close>
          </header>

          <div className="flex-1 overflow-y-auto">{children}</div>

          {footer ? (
            <footer className="flex items-center justify-end gap-3 border-t border-border px-5 py-3">
              {footer}
            </footer>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// From pos-business ee9e134, changed for the admin: Callvcal super admin's sizes and corners (the colours are ours). Keep the rest in step.
'use client';

/**
 * Dialog — a centred modal for focused work (a wizard step, a confirm with a
 * form in it). The Drawer stays the right choice for editing a record, where
 * the list behind it is useful context; a Dialog is for when the surrounding
 * page is irrelevant to the decision.
 */

import * as React from 'react';
import * as RD from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Dialog = RD.Root;
export const DialogTrigger = RD.Trigger;
export const DialogClose = RD.Close;

const SIZES = {
  sm: 'max-w-[420px]',
  md: 'max-w-[560px]',
  lg: 'max-w-[720px]',
  xl: 'max-w-[920px]',
} as const;

export function DialogContent({
  children,
  title,
  eyebrow,
  description,
  size = 'md',
  className,
  showClose = true,
  footer,
}: {
  children: React.ReactNode;
  title: string;
  /** A short line over the title: what it belongs to. */
  eyebrow?: string;
  description?: string;
  size?: keyof typeof SIZES;
  className?: string;
  showClose?: boolean;
  /** Action bar, pinned below the scroll area so it is always reachable. */
  footer?: React.ReactNode;
}) {
  return (
    <RD.Portal>
      <RD.Overlay className="animate-fade fixed inset-0 z-50 bg-surface-inverse/35 backdrop-blur-[2px]" />
      <RD.Content
        className={cn(
          'animate-pop fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col',
          'overflow-hidden rounded-[18px] bg-surface shadow-elev-4',
          SIZES[size],
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div className="min-w-0">
            {eyebrow ? (
              <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">{eyebrow}</p>
            ) : null}
            <RD.Title className="mt-0.5 truncate text-[18px] font-extrabold tracking-tight text-fg">{title}</RD.Title>
            {description ? (
              <RD.Description className="mt-0.5 text-[12px] text-fg-muted">{description}</RD.Description>
            ) : (
              // Radix warns without a description; keep it for screen readers.
              <RD.Description className="sr-only">{title}</RD.Description>
            )}
          </div>
          {showClose ? (
            <RD.Close
              aria-label="Close"
              className="-mr-1 -mt-1 rounded-md p-1.5 text-fg-subtle transition-colors hover:bg-surface-muted hover:text-fg"
            >
              <X className="size-4" />
            </RD.Close>
          ) : null}
        </div>
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer ? (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border bg-surface-muted px-6 py-3.5">
            {footer}
          </div>
        ) : null}
      </RD.Content>
    </RD.Portal>
  );
}


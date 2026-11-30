// From pos-business ee9e134; keep in step.
'use client';

import * as React from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { OPTION_HIGHLIGHT_RADIX, OPTION_HIGHLIGHT_RADIX_DANGER, OPTION_ROW } from './option-highlight';
import { Button } from './button';

/** Row actions: one overflow button with NAMED entries.
 *  Never a row of anonymous icons. */
export function RowMenu({ children, label = 'Actions' }: { children: React.ReactNode; label?: string }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="ghost" size="icon" aria-label={label}>
          <MoreHorizontal />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="z-50 min-w-44 overflow-hidden rounded-md border border-border bg-surface p-1 shadow-lg"
        >
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function RowMenuItem({
  className,
  danger,
  ...props
}: React.ComponentPropsWithoutRef<typeof DropdownMenu.Item> & { danger?: boolean }) {
  return (
    <DropdownMenu.Item
      className={cn(
        'flex cursor-pointer select-none items-center gap-2 rounded px-2.5 py-2 text-sm outline-none',
        OPTION_ROW,
        'data-[disabled]:pointer-events-none data-[disabled]:opacity-40',
        danger
          ? cn('text-danger', OPTION_HIGHLIGHT_RADIX_DANGER)
          : cn('text-fg', OPTION_HIGHLIGHT_RADIX),
        className,
      )}
      {...props}
    />
  );
}

export function RowMenuSeparator() {
  return <DropdownMenu.Separator className="my-1 h-px bg-border" />;
}

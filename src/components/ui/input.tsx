// From pos-business ee9e134, changed for the admin: Callvcal super admin's sizes and corners (the colours are ours). Keep the rest in step.
'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-fg placeholder:text-fg-subtle',
        'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-fg-subtle',
        'aria-[invalid=true]:border-danger',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'min-h-20 w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-[13px] text-fg placeholder:text-fg-subtle',
      'aria-[invalid=true]:border-danger',
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

/* NativeSelect was removed deliberately.
   A native <select> takes the OS font, metrics and chevron, so it never
   matches anything around it — it was the single most visible reason this
   app read as unstyled. Use `@/components/ui/select` (Select) for short
   fixed lists, or `@/components/ui/combobox` (Combobox) once the list is
   long enough that the user would rather type than hunt. */

// From pos-business ee9e134, changed for the admin: Callvcal super admin's sizes and corners (the colours are ours). Keep the rest in step.
import * as React from 'react';
import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import { Button } from './button';
import { cn } from '@/lib/utils';

/** Loading, empty and error all render at the same size inside the same frame,
 *  so the page never changes shape as data arrives. */
const SHELL = 'flex min-h-60 flex-col items-center justify-center gap-3 px-6 py-12 text-center';

export function LoadingState({ label = 'Loading…', className }: { label?: string; className?: string }) {
  return (
    <div className={cn(SHELL, className)} role="status" aria-live="polite">
      <Loader2 className="size-5 animate-spin text-fg-subtle" />
      <p className="text-sm text-fg-muted">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn(SHELL, className)}>
      <div className="flex size-16 items-center justify-center rounded-[18px] bg-primary-soft">
        <Inbox className="size-[26px] text-primary" />
      </div>
      <div className="space-y-1">
        <p className="text-[15px] font-bold text-fg">{title}</p>
        {description ? <p className="max-w-[340px] text-[13px] leading-[1.6] text-fg-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  description,
  onRetry,
  className,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div className={cn(SHELL, className)} role="alert">
      <div className="flex size-10 items-center justify-center rounded-full bg-danger-soft">
        <AlertCircle className="size-5 text-danger" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium text-fg">{title}</p>
        {description ? <p className="max-w-md text-sm text-fg-muted">{description}</p> : null}
      </div>
      {onRetry ? (
        <Button size="sm" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

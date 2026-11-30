// From pos-business ee9e134; keep in step.
import * as React from 'react';
import { cn } from '@/lib/utils';

/** The one card. Every page frame uses this — same background, border and radius. */
export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-card border border-border bg-surface shadow-[0_1px_2px_rgba(16,22,31,0.04)]', className)}
      {...props}
    />
  );
}

/** The one toolbar row: title/search left, actions right. Nothing else competes. */
export function CardToolbar({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex flex-wrap items-center gap-3 border-b border-border px-4 py-3', className)}
      {...props}
    />
  );
}

export function CardBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-4', className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('flex items-center gap-3 border-t border-border px-4 py-3', className)} {...props} />
  );
}

// From pos-business ee9e134; keep in step.
'use client';

/**
 * Skeleton — loading states that hold the page's shape.
 *
 * The house rule is that loading, empty and error render at the same height
 * inside the same frame so the page never changes shape as data arrives. A
 * spinner cannot do that; a skeleton shaped like the content can.
 */

import * as React from 'react';
import { cn } from '@/lib/utils';

export function Skeleton({
  className,
  rounded = 'md',
  style,
}: {
  className?: string;
  rounded?: 'sm' | 'md' | 'full';
  style?: React.CSSProperties;
}) {
  return (
    <div
      aria-hidden
      style={style}
      className={cn(
        'skeleton',
        rounded === 'full' ? 'rounded-full' : rounded === 'sm' ? 'rounded' : 'rounded-md',
        className,
      )}
    />
  );
}

/** Rows shaped like the items table, so the page does not jump on load. */
export function SkeletonRows({
  rows = 8,
  cols,
}: {
  rows?: number;
  /** Relative widths, e.g. [3,1,1] — defaults to a name/meta/price shape. */
  cols?: number[];
}) {
  const widths = cols ?? [4, 2, 1, 1];
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-border">
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-4 px-[var(--row-px)]" style={{ height: 'var(--row-h)' }}>
          {widths.map((w, c) => (
            <div key={c} style={{ flex: w }}>
              {/* Deterministic per-cell variation: a grid of identical bars
                  reads as a rendering bug, slight variance reads as text. */}
              <Skeleton className="h-3.5" style={{ width: `${62 + ((r * 7 + c * 23) % 34)}%` }} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

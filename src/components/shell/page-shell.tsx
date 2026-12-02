'use client';

/**
 * PageShell: the top bar plus the one scroll region, per screen (pos-business's, at ee9e134, with
 * Callvcal super admin's spacing).
 *
 * The app owns the viewport: `body` does not scroll, this does. `fill` hands the whole region to
 * the child (a list page: its toolbar touches the edges and its table scrolls inside). `pad` is the
 * normal padded, scrolling page.
 */

import * as React from 'react';
import { TopBar } from '@/components/shell/topbar';
import { cn } from '@/lib/utils';

export function PageShell({
  title,
  subtitle,
  bar,
  children,
  variant = 'pad',
}: {
  title: string;
  subtitle?: string;
  /** A strip pinned under the top bar (a list's toolbar, a record's Back and actions, tabs). */
  bar?: React.ReactNode;
  children: React.ReactNode;
  variant?: 'pad' | 'fill';
}) {
  return (
    <>
      <TopBar title={title} subtitle={subtitle} />
      {bar}
      <main className={cn('min-h-0 min-w-0 flex-1', variant === 'pad' ? 'scroll-thin overflow-y-auto p-6' : 'flex flex-col overflow-hidden')}>
        {children}
      </main>
    </>
  );
}

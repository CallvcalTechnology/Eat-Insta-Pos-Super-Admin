// From pos-business ee9e134; keep in step.
'use client';

/**
 * PageShell — the top bar plus the one scroll region, per screen.
 *
 * The app owns the viewport: `body` does not scroll, this does. That is what
 * stops a short table leaving a field of dead white below it — the scroll
 * region is exactly the height that is left, and the content fills it.
 *
 * Each page renders its own PageShell rather than the layout reading a title
 * out of context: passing `actions` (arbitrary React nodes) through context
 * would re-render every screen whenever any of them changed.
 */

import * as React from 'react';
import { TopBar } from '@/components/shell/topbar';
import { cn } from '@/lib/utils';

export function PageShell({
  title,
  subtitle,
  actions,
  tabs,
  children,
  /** `fill` hands the whole scroll region to the child (tables that scroll
   *  internally). `pad` is the normal padded, scrolling page. */
  variant = 'pad',
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  /** Section tabs, pinned between the bar and the scroll area so they stay
   *  put while the content under them scrolls. */
  tabs?: React.ReactNode;
  children: React.ReactNode;
  variant?: 'pad' | 'fill';
}) {
  return (
    <>
      <TopBar title={title} subtitle={subtitle} actions={actions} />
      {tabs ? <div className="shrink-0 border-b border-border bg-surface px-5">{tabs}</div> : null}
      <main
        className={cn(
          'min-h-0 min-w-0 flex-1',
          variant === 'pad' ? 'scroll-thin overflow-y-auto p-5' : 'flex flex-col overflow-hidden p-5',
        )}
      >
        {children}
      </main>
    </>
  );
}

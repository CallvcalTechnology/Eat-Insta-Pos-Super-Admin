// From pos-business a0c0b8c (src/components/menu/menu-tabs.tsx), changed for the admin: the tabs are
// passed in (each a link with its own href and active flag) and keep the scroll position, and the
// unused "Soon" tab is dropped; the look is pos-business's, unchanged. Keep the rest in step.
'use client';

/**
 * Section tabs: the Menu page's tabs in pos-business, a strip of links with
 * an underline under the active one.
 *
 * These are real links rather than a Radix Tabs widget because each tab is its
 * own URL: that keeps the browser's back button and deep links working. (The
 * admin has no @radix-ui/react-tabs, and the plan adds no package.)
 */

import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export interface TabLink {
  href: string;
  label: string;
  active: boolean;
}

export function Tabs({ tabs, 'aria-label': ariaLabel }: { tabs: readonly TabLink[]; 'aria-label': string }) {
  return (
    <nav aria-label={ariaLabel} className="scroll-thin -mb-px flex items-center gap-1 overflow-x-auto">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          scroll={false}
          aria-current={t.active ? 'page' : undefined}
          className={cn(
            'relative flex h-11 shrink-0 items-center whitespace-nowrap px-3 text-[13px] transition-colors',
            t.active ? 'font-[700] text-fg' : 'font-[600] text-fg-muted hover:text-fg',
          )}
        >
          {t.label}
          <span
            className={cn(
              'absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-primary transition-opacity',
              t.active ? 'opacity-100' : 'opacity-0',
            )}
          />
        </Link>
      ))}
    </nav>
  );
}

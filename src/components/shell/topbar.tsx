// From pos-business ee9e134; keep in step.
'use client';

/**
 * TopBar — geometry from Callvcal_partner_web's `TopBar.jsx`: a 60px row that
 * carries the page title on the left and whatever controls the screen itself
 * supplies on the right. The business switcher is NOT here: it is the
 * sidebar's footer card, exactly as in partner-web.
 *
 * The title lives here rather than in each page, so every screen gets the same
 * header without a PageHeader copy-paste per route.
 *
 * There is no search control. Partner-web has a ⌘K palette; we have no global
 * search to open yet, and a button that opens nothing is worse than no button
 * (UI-STYLE-SOURCE.md records the deferral).
 */

import * as React from 'react';
import { SHELL_HEADER_HEIGHT } from '@/components/shell/sidebar';

export function TopBar({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    // The height is on the border-box header, not on an inner div, so the
    // border lands on y=60 — the same pixel as the sidebar's logo-row border.
    <header
      className="relative z-10 flex shrink-0 items-center gap-3 border-b border-border bg-surface px-6"
      style={{ height: SHELL_HEADER_HEIGHT }}
    >
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[16px] font-[600] leading-tight tracking-[-0.3px] text-fg">{title}</h1>
        {subtitle ? (
          // Hidden below sm: the bar is a fixed 60px and the subtitle is the
          // expendable half, so on a narrow screen it would otherwise spill.
          <p className="mt-0.5 hidden truncate text-[11px] font-[500] text-fg-subtle sm:block">{subtitle}</p>
        ) : null}
      </div>

      {actions}
    </header>
  );
}

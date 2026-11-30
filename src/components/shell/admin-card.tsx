'use client';

/**
 * The sidebar's footer card: the signed-in platform admin and Sign out.
 *
 * It sits where pos-business has its business switcher
 * (src/components/shell/brand-switcher.tsx at ee9e134) and is that card's
 * inert face, line for line: the same row frame, the 32px gradient initials
 * disc, the name in 12px/700 with a 10px second line, and the sign-out button
 * at the end of the row (under it when the rail is collapsed). The admin has
 * no businesses, so there is no popover to open; that is the one difference,
 * reported in the W1 report.
 */

import * as React from 'react';
import { LogOut } from 'lucide-react';
import { useAdmin } from '@/lib/session';
import { displayText } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Up to two initials, the rule the business switcher's avatar uses. */
function initialsOf(name: string) {
  return (
    name
      .split(/\s+/)
      .map((w) => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'EA'
  );
}

function Avatar({ name, loading }: { name: string; loading?: boolean }) {
  if (loading) return <span aria-hidden className="skeleton size-8 shrink-0 rounded-full" />;
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-8 shrink-0 select-none items-center justify-center rounded-full',
        'bg-[linear-gradient(135deg,var(--brand-400),var(--brand-700))] text-[11px] font-[800] text-primary-fg',
      )}
    >
      {initialsOf(name)}
    </span>
  );
}

// The business switcher's frame classes, unchanged (explicit pixel radii on
// purpose: this project remaps rounded-lg/xl).
const ROW_FRAME = 'relative flex items-center rounded-[12px] transition-colors hover:bg-surface-muted';
const SIGN_OUT =
  'flex items-center justify-center rounded-[8px] text-fg-subtle transition-colors hover:bg-danger-soft hover:text-danger';

export function AdminCard({ collapsed = false }: { collapsed?: boolean }) {
  const { me, signOut } = useAdmin();
  const loading = !me;
  const name = displayText(me?.name, 'Eatinsta admin');

  const slot = collapsed
    ? 'flex w-full items-center justify-center rounded-[12px] px-2.5 py-2'
    : 'group flex min-w-0 flex-1 items-center gap-2.5 rounded-[12px] py-2 pl-2.5 text-left';

  const face = (
    <span className={slot} title={collapsed ? name : undefined}>
      <Avatar name={name} loading={loading} />
      {!collapsed ? (
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[12px] font-[700] text-fg">
            {loading ? <span className="skeleton block h-[11px] w-24 rounded-sm" /> : name}
          </span>
          <span className="block truncate text-[10px] text-fg-subtle">
            {loading ? <span className="skeleton block h-[9px] w-14 rounded-sm" /> : 'Eatinsta admin'}
          </span>
        </span>
      ) : null}
    </span>
  );

  const signOutButton = (
    <button
      type="button"
      onClick={() => void signOut()}
      aria-label="Sign out"
      title="Sign out"
      className={cn(SIGN_OUT, collapsed ? 'mt-1.5 w-full rounded-[12px] py-2' : 'size-7')}
    >
      <LogOut size={collapsed ? 15 : 14} />
    </button>
  );

  if (collapsed) {
    return (
      <>
        <div className={cn(ROW_FRAME, 'justify-center')}>{face}</div>
        {signOutButton}
      </>
    );
  }
  return (
    <div className={cn(ROW_FRAME, 'gap-2.5 pr-2.5')}>
      {face}
      {signOutButton}
    </div>
  );
}

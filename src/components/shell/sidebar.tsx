// From pos-business ee9e134 (src/components/shell/sidebar.tsx), changed for the admin; keep the rest in step.
'use client';

/**
 * Sidebar — the shell geometry is taken from Callvcal_partner_web
 * (`src/components/dashboard/Sidebar.jsx`): a full-height rail on the left,
 * 252px wide and 72px collapsed, whose logo row is exactly as tall as the top
 * bar so their bottom borders form one line across the app.
 *
 * Nav-item anatomy is theirs line for line — `rounded-lg px-2.5 py-2.5 gap-3`,
 * a 17px icon, a `13px/leading-none` label at 600 (700 when active), a solid
 * brand fill for the active row and a soft tint on hover. Collapsed, the label
 * drops out and the row centres its icon, with the label on a tooltip.
 *
 * Colours are ours, not theirs — every value below is a token. The palette is
 * expected to change; the geometry is not.
 */

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Smartphone,
  Store,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import { AdminCard } from '@/components/shell/admin-card';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

/** Shared with the shell skeleton so the page does not shift when it swaps in. */
export const SIDEBAR_WIDTH = 252;
export const SIDEBAR_WIDTH_COLLAPSED = 72;
/** Logo row and top bar share this, so the border-b lines up. */
export const SHELL_HEADER_HEIGHT = 60;

const COLLAPSE_KEY = 'eia.sidebarCollapsed';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/**
 * The admin's lists: Stores first (EATINSTA_M2A_INSIGHTS_PLAN, W1; the route
 * keeps its code name), then the O1 plan's two. A store's, a key's and an
 * install's page are not rail entries: they light their list's entry. The
 * landing page and the logo stay on Installs.
 */
export const NAV: NavItem[] = [
  { href: '/restaurants', label: 'Stores', icon: Store },
  { href: '/installs', label: 'Installs', icon: Smartphone },
  { href: '/keys', label: 'Activation keys', icon: KeyRound },
];

/**
 * Which rail entry a path belongs to — the LONGEST matching href wins.
 *
 * `/menu` is both a destination and the parent of screens that are tabs
 * rather than rail entries (`/menu/add-ons`, `/menu/labels`, `/menu/taxes`).
 * An `exact` match on `/menu` left those three with nothing lit at all: the
 * rail told the owner he was nowhere. Longest-prefix keeps `/menu/channels`
 * on its own entry and parks every other `/menu/*` on Menu, and a rail entry
 * added later automatically takes its own children with it.
 *
 * Exported for the test that walks every route.
 */
export function activeNavHref(pathname: string): string | null {
  let best: string | null = null;
  for (const { href } of NAV) {
    const matches = pathname === href || pathname.startsWith(`${href}/`);
    if (matches && (best === null || href.length > best.length)) best = href;
  }
  return best;
}

/**
 * Collapsed state, held in an external store rather than an effect.
 *
 * localStorage does not exist on the server, so the server and the hydrating
 * client must agree on `false` first and only then adopt the stored value.
 * useSyncExternalStore does exactly that, and unlike a read-in-an-effect it
 * does not write state during render-commit (which React now flags).
 */
const collapseStore = {
  value: false,
  listeners: new Set<() => void>(),
  read() {
    try {
      return window.localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false; // private mode — stay expanded
    }
  },
  subscribe(fn: () => void) {
    // Adopt the persisted value the first time anything subscribes, which is
    // after hydration, so the two renders never disagree.
    const stored = collapseStore.read();
    if (stored !== collapseStore.value) {
      collapseStore.value = stored;
      queueMicrotask(() => collapseStore.listeners.forEach((l) => l()));
    }
    collapseStore.listeners.add(fn);
    return () => collapseStore.listeners.delete(fn);
  },
  get: () => collapseStore.value,
  getServer: () => false,
  toggle() {
    collapseStore.value = !collapseStore.value;
    try {
      window.localStorage.setItem(COLLAPSE_KEY, collapseStore.value ? '1' : '0');
    } catch {
      /* nothing to persist to */
    }
    collapseStore.listeners.forEach((l) => l());
  },
};

export function useSidebarCollapsed() {
  const collapsed = React.useSyncExternalStore(
    collapseStore.subscribe,
    collapseStore.get,
    collapseStore.getServer,
  );
  return { collapsed, toggle: collapseStore.toggle };
}

/** The collapse/expand chevron — one button, two positions. */
function RailToggle({
  collapsed,
  onToggle,
}: {
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      className={cn(
        'flex items-center justify-center bg-primary-soft text-primary-soft-fg transition-colors hover:bg-brand-100',
        // Explicit pixels, not `rounded-lg`/`rounded-xl`: our scale remaps those
        // to 14/18px, which on a 28px or 36px box is a circle. Partner-web's
        // Tailwind defaults are 8px and 12px — the shape, not the class name.
        collapsed ? 'mx-auto mb-2 size-9 rounded-[12px]' : 'size-7 rounded-[8px]',
      )}
    >
      {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={14} />}
    </button>
  );
}

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const pathname = usePathname();
  const current = activeNavHref(pathname);

  return (
    <aside
      className="relative z-10 flex h-screen shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-200"
      style={{
        width: collapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH,
        minWidth: collapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH,
      }}
    >
      {/* Logo row — same height as the top bar so the borders align. */}
      {/* Border-box, so the border sits ON y=60 — the top bar does the same, and
          the two make one unbroken line across the app. */}
      <div
        className="flex shrink-0 items-center border-b border-border"
        style={{
          height: SHELL_HEADER_HEIGHT,
          padding: collapsed ? 0 : '0 18px',
          justifyContent: collapsed ? 'center' : 'space-between',
        }}
      >
        <Link href="/installs" className="flex items-center gap-2.5">
          <span className="flex size-[34px] shrink-0 items-center justify-center rounded-[10px] bg-primary text-primary-fg">
            <UtensilsCrossed className="size-[18px]" />
          </span>
          {!collapsed ? (
            <span className="text-[15px] font-[800] leading-none tracking-[-0.4px] text-fg">Eatinsta admin</span>
          ) : null}
        </Link>

        {!collapsed ? <RailToggle collapsed={false} onToggle={onToggle} /> : null}
      </div>

      {/* Nav */}
      <nav aria-label="Main" className="scroll-thin flex flex-1 flex-col gap-0.5 overflow-y-auto p-2.5 pt-3">
        {collapsed ? <RailToggle collapsed onToggle={onToggle} /> : null}

        {NAV.map((item) => {
          const active = item.href === current;
          const Icon = item.icon;
          const link = (
            <Link
              href={item.href}
              // Collapsed there is no visible label, and a tooltip is not an
              // accessible name — so the row says what it is either way.
              aria-label={collapsed ? item.label : undefined}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex items-center gap-3 rounded-[8px] px-2.5 py-2.5 text-left transition-all duration-150',
                active
                  ? 'bg-primary text-primary-fg hover:opacity-90'
                  : 'text-fg hover:bg-surface-sunken hover:text-fg',
                collapsed && 'justify-center px-0',
              )}
            >
              <Icon size={17} className={cn('shrink-0', active ? 'text-primary-fg' : 'text-fg-muted')} />
              {!collapsed ? (
                <span className={cn('relative text-[13px] leading-none', active ? 'font-[700]' : 'font-[600]')}>
                  {item.label}
                </span>
              ) : null}
            </Link>
          );

          // Collapsed, the label is the only thing identifying the row, so it
          // moves onto a tooltip beside the rail.
          return collapsed ? (
            <Tooltip key={item.href} label={item.label} side="right">
              {link}
            </Tooltip>
          ) : (
            <React.Fragment key={item.href}>{link}</React.Fragment>
          );
        })}
      </nav>

      {/* The signed-in admin, in the business switcher's place: the admin has
          no businesses to switch between (O1 plan, scope decisions). */}
      <div className="shrink-0 border-t border-border p-2.5">
        <AdminCard collapsed={collapsed} />
      </div>
    </aside>
  );
}

'use client';

/**
 * Sidebar: Callvcal super admin's rail (src/components/admin/PlatformSidebar.jsx), line for line:
 * 272px wide and 72px collapsed, collapsible groups with an indented list on a guide line, the
 * signed-in admin and Sign out at the foot. Only the colours are ours; every one is a token.
 *
 * A group whose sections this admin's role does not open is not shown at all.
 */

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, ChevronLeft, ChevronRight, LogOut, UtensilsCrossed } from 'lucide-react';
import { Avatar } from '@/components/shell/avatar';
import { useShell } from '@/components/shell/shell-context';
import { Tooltip } from '@/components/ui/tooltip';
import { browserStore } from '@/lib/browser-store';
import { buildLabel } from '@/lib/build-info';
import { displayText } from '@/lib/format';
import { activeNavItem, isGroup, navFor, type NavGroup, type NavItem } from '@/lib/nav';
import { cn } from '@/lib/utils';

export const SIDEBAR_WIDTH = 272;
export const SIDEBAR_WIDTH_COLLAPSED = 72;
/** The logo row and the top bar share this, so their borders make one line. */
export const SHELL_HEADER_HEIGHT = 64;

const collapsedStore = browserStore('eia.sidebarCollapsed', '0');

export function Sidebar() {
  const shell = useShell();
  const collapsed = collapsedStore.use() === '1';
  const toggle = () => collapsedStore.set(collapsed ? '0' : '1');
  const active = activeNavItem(usePathname())?.href ?? null;
  const version = buildLabel();
  const entries = React.useMemo(() => navFor(shell?.me.permissions ?? [], shell?.me.role.isSuperAdmin ?? false), [shell?.me.permissions, shell?.me.role.isSuperAdmin]);

  // Groups start open; one the admin closed stays closed until they open a page inside it.
  const [closed, setClosed] = React.useState<Record<string, boolean>>({});
  const [seen, setSeen] = React.useState(active);
  if (active !== seen) {
    setSeen(active);
    const holding = entries.filter(isGroup).find((g) => g.children.some((c) => c.href === active));
    if (holding && closed[holding.id]) setClosed((s) => ({ ...s, [holding.id]: false }));
  }

  return (
    <aside
      className="relative z-10 flex h-screen shrink-0 flex-col overflow-hidden border-r border-border bg-surface transition-[width] duration-200"
      style={{ width: collapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH }}
    >
      <div
        className={cn('flex shrink-0 items-center border-b border-border', collapsed ? 'justify-center' : 'justify-between px-[18px]')}
        style={{ height: SHELL_HEADER_HEIGHT }}
      >
        <Link href="/overview" className="flex items-center gap-2.5" aria-label="Eatinsta admin">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-primary text-primary-fg">
            <UtensilsCrossed className="size-[17px]" />
          </span>
          {!collapsed ? (
            <span className="flex items-center gap-1.5">
              <span className="text-[15px] font-extrabold tracking-tight text-fg">Eatinsta</span>
              <span className="rounded-[6px] bg-primary-soft px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-soft-fg">
                Admin
              </span>
            </span>
          ) : null}
        </Link>
        {!collapsed ? (
          <button
            type="button"
            onClick={toggle}
            aria-label="Collapse sidebar"
            className="flex items-center justify-center rounded-[10px] bg-surface-sunken p-1.5 text-fg-muted hover:bg-border"
          >
            <ChevronLeft size={15} />
          </button>
        ) : null}
      </div>

      <nav aria-label="Main" className="scroll-thin flex flex-1 flex-col gap-0.5 overflow-y-auto p-2">
        {entries.map((entry, i) => {
          if (!isGroup(entry)) {
            // A line before the first leaf after a group, as before every group.
            const after = entries[i - 1];
            return (
              <div key={entry.href} className="flex flex-col">
                {after && isGroup(after) ? <Divider /> : null}
                <Leaf item={entry} active={entry.href === active} collapsed={collapsed} top />
              </div>
            );
          }
          const group = entry;
          return collapsed ? (
            <div key={group.id} className="flex flex-col">
              {i > 0 ? <Divider /> : null}
              {group.children.map((c) => (
                <Leaf key={c.href} item={c} active={c.href === active} collapsed />
              ))}
            </div>
          ) : (
            <Group
              key={group.id}
              group={group}
              divider={i > 0}
              active={active}
              expanded={!closed[group.id]}
              onToggle={() => setClosed((s) => ({ ...s, [group.id]: !s[group.id] }))}
            />
          );
        })}
      </nav>

      {collapsed ? (
        <div className="flex shrink-0 flex-col items-center gap-1 border-t border-border p-2.5" title={version || undefined}>
          <button
            type="button"
            onClick={() => void shell?.signOut()}
            aria-label="Sign out"
            className="flex items-center justify-center rounded-[10px] p-1.5 text-fg-subtle hover:bg-danger-soft hover:text-danger"
          >
            <LogOut size={15} />
          </button>
          <button
            type="button"
            onClick={toggle}
            aria-label="Expand sidebar"
            className="flex items-center justify-center rounded-[10px] p-1.5 text-fg-subtle hover:bg-surface-muted"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      ) : shell ? (
        <div className="flex shrink-0 items-center gap-2.5 border-t border-border p-3.5">
          <Avatar name={shell.me.name} color={shell.me.role.color} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-fg">{displayText(shell.me.name)}</p>
            <p className="truncate text-[11px] text-fg-muted">{displayText(shell.me.role.name)}</p>
            {version ? (
              <p className="truncate font-mono text-[10px] text-fg-subtle" data-testid="build-version">
                {version}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => void shell.signOut()}
            aria-label="Sign out"
            title="Sign out"
            className="flex items-center justify-center rounded-[8px] p-1.5 text-fg-subtle hover:bg-danger-soft hover:text-danger"
          >
            <LogOut size={15} />
          </button>
        </div>
      ) : null}
    </aside>
  );
}

const Divider = () => <div className="mx-3 my-1.5 h-px shrink-0 bg-border" />;

function Group({
  group,
  divider,
  active,
  expanded,
  onToggle,
}: {
  group: NavGroup;
  divider: boolean;
  active: string | null;
  expanded: boolean;
  onToggle: () => void;
}) {
  const Icon = group.icon;
  const holdsActive = group.children.some((c) => c.href === active);
  return (
    <div className="flex flex-col">
      {divider ? <Divider /> : null}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className={cn(
          'flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 transition-colors duration-150',
          holdsActive && !expanded ? 'bg-primary-soft' : 'hover:bg-surface-muted',
        )}
      >
        <Icon size={17} strokeWidth={2.1} className={cn('shrink-0', holdsActive ? 'text-primary' : 'text-fg-muted')} />
        <span
          className={cn(
            'min-w-0 flex-1 truncate text-left text-[12px] font-extrabold uppercase tracking-[0.05em]',
            holdsActive ? 'text-primary' : 'text-fg',
          )}
        >
          {group.label}
        </span>
        <ChevronDown
          size={15}
          className={cn('shrink-0 transition-transform duration-200', holdsActive ? 'text-primary' : 'text-fg-subtle', !expanded && '-rotate-90')}
        />
      </button>
      {expanded ? (
        <div className="mb-1 ml-[19px] mt-0.5 flex flex-col gap-0.5 border-l border-border pl-2">
          {group.children.map((c) => (
            <Leaf key={c.href} item={c} active={c.href === active} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Leaf({ item, active, collapsed = false, top = false }: { item: NavItem; active: boolean; collapsed?: boolean; top?: boolean }) {
  const Icon = item.icon;
  const link = (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      // Collapsed there is no visible label, and a tooltip is not an accessible name.
      aria-label={collapsed ? item.label : undefined}
      className={cn(
        'relative flex w-full items-center gap-3 whitespace-nowrap rounded-[10px] transition-all duration-150',
        top ? 'text-[14px]' : 'text-[13.5px]',
        collapsed ? 'justify-center py-2.5' : top ? 'px-3 py-2.5' : 'px-3 py-2',
        active ? 'bg-primary-soft font-bold text-primary' : cn('text-fg hover:bg-surface-muted', top ? 'font-semibold' : 'font-medium'),
      )}
    >
      {active && top && !collapsed ? (
        <span aria-hidden className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />
      ) : null}
      <Icon
        size={collapsed || top ? 18 : 16}
        strokeWidth={active ? 2.2 : 1.9}
        className={cn('shrink-0', active ? 'text-primary' : 'text-fg-muted')}
      />
      {!collapsed ? <span className="min-w-0 flex-1 truncate text-left">{item.label}</span> : null}
    </Link>
  );
  return collapsed ? (
    <Tooltip label={item.label} side="right">
      {link}
    </Tooltip>
  ) : (
    link
  );
}

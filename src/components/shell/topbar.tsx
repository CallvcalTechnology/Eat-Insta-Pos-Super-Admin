'use client';

/**
 * TopBar: Callvcal super admin's (src/components/admin/PlatformTopBar.jsx): 64px, the page's title
 * and subtitle, then search (⌘K), the theme switch, the bell and the signed-in admin.
 *
 * Callvcal's bell shows made-up notices. Ours shows what other admins really did (Admin Activity),
 * and is there only for a role that may read it.
 */

import * as React from 'react';
import Link from 'next/link';
import * as Popover from '@radix-ui/react-popover';
import { useQuery } from '@tanstack/react-query';
import { Bell, Check, ChevronDown, LogOut, Moon, Search, Settings, Sun, UserCircle } from 'lucide-react';
import { ActivityDot } from '@/components/admin/activity-dot';
import { Avatar } from '@/components/shell/avatar';
import { useShell, type ShellValue } from '@/components/shell/shell-context';
import { SHELL_HEADER_HEIGHT } from '@/components/shell/sidebar';
import { actionText } from '@/lib/admin-actions';
import { platformApi } from '@/lib/api/endpoints';
import { browserStore } from '@/lib/browser-store';
import { activeNavItem, mayOpen } from '@/lib/nav';
import { displayText, relativeTime } from '@/lib/format';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** The Admin Settings entry, as the sidebar opens it. */
const SETTINGS_ITEM = activeNavItem('/settings');

export function TopBar({ title, subtitle }: { title: string; subtitle?: string }) {
  const shell = useShell();
  return (
    <header
      className="relative z-10 flex shrink-0 items-center gap-3.5 border-b border-border bg-surface px-6"
      style={{ height: SHELL_HEADER_HEIGHT }}
    >
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[17px] font-bold leading-tight text-fg">{title}</h1>
        {subtitle ? <p className="mt-0.5 hidden truncate text-[12px] text-fg-muted sm:block">{subtitle}</p> : null}
      </div>
      {shell ? <Controls shell={shell} /> : null}
    </header>
  );
}

const SQUARE =
  'flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-border bg-surface-muted text-fg-muted transition hover:bg-surface';
const PANEL = 'animate-pop z-50 overflow-hidden rounded-[18px] border border-border bg-surface shadow-elev-3 outline-none';

function Controls({ shell }: { shell: ShellValue }) {
  const { theme, setTheme } = useTheme();
  const flip = () => setTheme(theme === 'dark' ? 'light' : 'dark');
  return (
    <>
      <button
        type="button"
        onClick={shell.openPalette}
        aria-label="Search"
        className="hidden w-[220px] shrink-0 items-center gap-2 rounded-[10px] border border-border bg-surface-muted px-3.5 py-2 transition hover:bg-surface md:flex"
      >
        <Search size={14} className="text-fg-subtle" />
        <span className="flex-1 text-left text-[13px] text-fg-subtle">Search…</span>
        <kbd className="rounded-[6px] bg-surface px-1.5 py-0.5 font-sans text-[10.5px] font-bold text-fg-muted shadow-elev-1">⌘K</kbd>
      </button>
      <button type="button" onClick={flip} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} className={SQUARE}>
        {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
      </button>
      {shell.me.permissions.includes('audit') ? <Notifications /> : null}
      <Profile shell={shell} onFlipTheme={flip} dark={theme === 'dark'} />
    </>
  );
}

// ── the bell ──

const seenStore = browserStore('eia.activitySeenAt', '');
const SHOWN = 8;

function Notifications() {
  const [open, setOpen] = React.useState(false);
  const seenAt = seenStore.use();
  const { data } = useQuery({
    queryKey: ['audit', 'bell'],
    queryFn: ({ signal }) => platformApi.auditLogs({ others: true, limit: SHOWN }, signal),
    refetchInterval: 120_000,
  });
  const items = data?.items ?? [];
  const isNew = (at: string) => at > seenAt;
  const unread = items.filter((i) => isNew(i.at)).length;

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className={cn(SQUARE, 'relative')} aria-label={unread > 0 ? `Notifications, ${unread} new` : 'Notifications'}>
        <Bell size={17} />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full border-[1.5px] border-surface bg-danger px-1 text-[9px] font-bold text-white">
            {unread}
          </span>
        ) : null}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className={cn(PANEL, 'w-[330px]')} aria-label="Notifications">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="text-[14px] font-bold text-fg">Notifications</span>
            <button
              type="button"
              disabled={unread === 0}
              onClick={() => seenStore.set(items[0]?.at ?? '')}
              className="text-[11px] font-semibold text-primary disabled:cursor-default disabled:text-fg-subtle"
            >
              Mark all read
            </button>
          </div>
          <div className="scroll-thin max-h-[340px] overflow-y-auto">
            {items.length === 0 ? <p className="px-4 py-8 text-center text-[13px] text-fg-muted">Nothing yet</p> : null}
            {items.map((i) => (
              <div
                key={i.id}
                className={cn('flex items-start gap-2.5 border-b border-border px-4 py-3 last:border-0', isNew(i.at) && 'bg-primary-soft')}
              >
                <ActivityDot category={i.category} className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium leading-snug text-fg [overflow-wrap:anywhere]">
                    {actionText(i.action)} · {displayText(i.entityLabel)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-fg-subtle">
                    {displayText(i.actorName)} · {relativeTime(i.at)}
                  </p>
                </div>
                {isNew(i.at) ? <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" /> : null}
              </div>
            ))}
          </div>
          <Link
            href="/admin-activity"
            onClick={() => setOpen(false)}
            className="block w-full border-t border-border bg-surface-muted py-2.5 text-center text-[12px] font-semibold text-primary hover:bg-primary-soft"
          >
            View admin activity
          </Link>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

// ── the signed-in admin ──

const MENU_ROW =
  'flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[13px] font-medium text-fg hover:bg-surface-muted';

function Profile({ shell, dark, onFlipTheme }: { shell: ShellValue; dark: boolean; onFlipTheme: () => void }) {
  const [open, setOpen] = React.useState(false);
  const { me } = shell;
  const name = displayText(me.name);
  const ThemeIcon = dark ? Sun : Moon;
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label="Your account"
        className="flex shrink-0 items-center gap-2.5 rounded-full border border-border bg-surface-muted py-1 pl-1 pr-2.5 transition hover:bg-surface"
      >
        <Avatar name={me.name} color={me.role.color} className="size-7 text-[11px]" />
        <span className="hidden max-w-40 text-left leading-tight sm:block">
          <span className="block truncate text-[12px] font-semibold text-fg">{name}</span>
          <span className="block truncate text-[10.5px] text-fg-muted">{displayText(me.role.name)}</span>
        </span>
        <ChevronDown size={14} className="text-fg-subtle" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className={cn(PANEL, 'w-[260px]')} aria-label="Your account">
          <div className="flex items-center gap-3 border-b border-border px-4 py-3.5">
            <Avatar name={me.name} color={me.role.color} className="size-10 text-[14px]" />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold text-fg">{name}</p>
              <p className="truncate text-[11px] text-fg-muted">{displayText(me.email)}</p>
              <span className="mt-1 inline-block rounded-[6px] bg-primary-soft px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-primary-soft-fg">
                {displayText(me.role.name)}
              </span>
            </div>
          </div>
          <div className="p-1.5">
            <Link href="/account" onClick={() => setOpen(false)} className={MENU_ROW}>
              <UserCircle size={15} className="text-fg-muted" /> My account
            </Link>
            {/* The sidebar's own rule for Admin Settings: `settings`, or `subscriptions` for its One-time payment tab. */}
            {SETTINGS_ITEM && mayOpen(SETTINGS_ITEM, me.permissions) ? (
              <Link href="/settings" onClick={() => setOpen(false)} className={MENU_ROW}>
                <Settings size={15} className="text-fg-muted" /> Admin settings
              </Link>
            ) : null}
            <button type="button" onClick={onFlipTheme} className={MENU_ROW}>
              <ThemeIcon size={15} className="text-fg-muted" />
              <span className="flex-1">{dark ? 'Light mode' : 'Dark mode'}</span>
              {dark ? <Check size={13} className="text-primary" /> : null}
            </button>
          </div>
          <div className="border-t border-border p-1.5">
            <button
              type="button"
              onClick={() => void shell.signOut()}
              className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[13px] font-semibold text-danger hover:bg-danger-soft"
            >
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

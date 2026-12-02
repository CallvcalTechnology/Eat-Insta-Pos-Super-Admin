'use client';

/**
 * ⌘K: Callvcal super admin's palette (AdminCommandPalette.jsx). It jumps to a section, or to a
 * business, user, store, install or key the server finds (from 2 characters, after a short pause). Only what
 * this admin's role opens is offered or asked for.
 */

import * as React from 'react';
import { useRouter } from 'next/navigation';
import * as Dialog from '@radix-ui/react-dialog';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowRight, Building2, KeyRound, Loader2, Search, Smartphone, Store, User, type LucideIcon } from 'lucide-react';
import { installName } from '@/components/installs/installs-table';
import { storeName } from '@/components/restaurants/restaurants-table';
import { platformApi } from '@/lib/api/endpoints';
import type { AdminCapability } from '@/lib/api/types';
import { displayText, formatPhone } from '@/lib/format';
import { useDebounced } from '@/lib/hooks/debounce';
import { isGroup, navFor } from '@/lib/nav';
import { cn } from '@/lib/utils';

interface Jump {
  id: string;
  href: string;
  label: string;
  sub?: string;
  section: string;
  icon: LucideIcon;
}

const MIN_CHARS = 2;
const LIMIT = 6;

async function lookUp(q: string, permissions: readonly AdminCapability[], signal: AbortSignal): Promise<Jump[]> {
  const may = (c: AdminCapability) => permissions.includes(c);
  const none = Promise.resolve({ items: [] });
  const [businesses, users, stores, installs, keys] = await Promise.all([
    may('businesses') ? platformApi.businesses.list({ q, limit: LIMIT }, signal) : none,
    may('users') ? platformApi.users.list({ q, limit: LIMIT }, signal) : none,
    may('stores') ? platformApi.restaurants.list({ q, limit: LIMIT }, signal) : none,
    may('installs') ? platformApi.installs.list({ q, limit: LIMIT }, signal) : none,
    may('keys') ? platformApi.keys.list({ q, limit: LIMIT }, signal) : none,
  ]);
  return [
    ...businesses.items.map((b) => ({
      id: `b-${b.id}`,
      href: `/businesses/${b.id}`,
      label: displayText(b.name),
      sub: b.owner ? displayText(b.owner.name) : undefined,
      section: 'Jump to business',
      icon: Building2,
    })),
    ...users.items.map((u) => ({
      id: `u-${u.id}`,
      href: `/users/${u.id}`,
      label: displayText(u.name),
      sub: u.email ? displayText(u.email) : formatPhone(u.phone),
      section: 'Jump to user',
      icon: User,
    })),
    ...stores.items.map((s) => ({
      id: `s-${s.id}`,
      href: `/restaurants/${s.id}`,
      label: storeName(s),
      sub: displayText(s.tenant.name),
      section: 'Jump to store',
      icon: Store,
    })),
    ...installs.items.map((i) => ({
      id: `i-${i.id}`,
      href: `/installs/${i.id}`,
      label: installName(i),
      sub: i.key.shortName,
      section: 'Jump to install',
      icon: Smartphone,
    })),
    ...keys.items.map((k) => ({
      id: `k-${k.id}`,
      href: `/keys/${k.id}`,
      label: k.shortName,
      sub: displayText(k.label),
      section: 'Jump to key',
      icon: KeyRound,
    })),
  ];
}

export function CommandPalette({
  open,
  onOpenChange,
  permissions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  permissions: readonly AdminCapability[];
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="animate-fade fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className="animate-pop fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-2rem)] max-w-[580px] -translate-x-1/2 overflow-hidden rounded-[18px] bg-surface shadow-elev-4 outline-none"
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <Body permissions={permissions} onClose={() => onOpenChange(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Body({ permissions, onClose }: { permissions: readonly AdminCapability[]; onClose: () => void }) {
  const router = useRouter();
  const [text, setText] = React.useState('');
  const [highlight, setHighlight] = React.useState(0);
  const typed = text.trim();
  const q = useDebounced(typed);
  const searching = typed.length >= MIN_CHARS;

  const found = useQuery({
    queryKey: ['palette', q, permissions],
    queryFn: ({ signal }) => lookUp(q, permissions, signal),
    enabled: searching && q.length >= MIN_CHARS,
    placeholderData: keepPreviousData,
  });
  const pending = searching && (found.isFetching || q !== typed);

  const sections: Jump[] = navFor(permissions).flatMap((e) =>
    (isGroup(e) ? e.children : [e]).map((c) => ({ id: c.href, href: c.href, label: c.label, section: isGroup(e) ? e.label : 'Navigate', icon: c.icon })),
  );
  const needle = typed.toLowerCase();
  const matching = needle ? sections.filter((s) => `${s.label} ${s.section}`.toLowerCase().includes(needle)) : sections;
  // Never the last query's rows under a new one.
  const flat = [...(searching && q === typed ? (found.data ?? []) : []), ...matching];
  const active = Math.min(highlight, Math.max(flat.length - 1, 0));

  const go = (jump: Jump | undefined) => {
    if (!jump) return;
    onClose();
    router.push(jump.href);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight(Math.min(active + 1, flat.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight(Math.max(active - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(flat[active]);
    }
  };

  return (
    <>
      <div className="flex items-center gap-3 border-b border-border px-4 py-3.5">
        {pending ? <Loader2 size={16} className="animate-spin text-primary" /> : <Search size={16} className="text-fg-muted" />}
        <input
          autoFocus
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setHighlight(0);
          }}
          onKeyDown={onKeyDown}
          aria-label="Search"
          placeholder="Jump to a section, business, user, store or key…"
          className="flex-1 bg-transparent text-[14px] text-fg outline-none placeholder:text-fg-subtle"
        />
        <kbd className="rounded-[6px] bg-surface-sunken px-1.5 py-0.5 font-sans text-[11px] font-bold text-fg-muted">esc</kbd>
      </div>
      <div className="scroll-thin max-h-[55vh] overflow-y-auto p-2">
        {found.isError && searching ? (
          <p className="px-3 py-1.5 text-[11px] text-danger">Could not search just now. Sections still work.</p>
        ) : null}
        {flat.length === 0 ? (
          <p className="px-3 py-8 text-center text-[13px] text-fg-muted">{pending ? 'Searching…' : `No matches for “${typed}”`}</p>
        ) : (
          flat.map((jump, i) => (
            <React.Fragment key={jump.id}>
              {i === 0 || flat[i - 1]!.section !== jump.section ? (
                <p className="px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-wide text-fg-subtle">{jump.section}</p>
              ) : null}
              <button
                type="button"
                onMouseEnter={() => setHighlight(i)}
                onClick={() => go(jump)}
                className={cn('flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-left', i === active && 'bg-primary-soft')}
              >
                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-[8px]',
                    i === active ? 'bg-surface text-primary' : 'bg-surface-sunken text-fg-muted',
                  )}
                >
                  <jump.icon size={13} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate text-[13px]', i === active ? 'font-bold text-primary' : 'font-medium text-fg')}>{jump.label}</span>
                  {jump.sub ? <span className="block truncate text-[11px] text-fg-subtle">{jump.sub}</span> : null}
                </span>
                {i === active ? <ArrowRight size={13} className="text-primary" /> : null}
              </button>
            </React.Fragment>
          ))
        )}
      </div>
      <div className="flex items-center justify-between border-t border-border bg-surface-muted px-4 py-2 text-[11px] text-fg-muted">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <kbd className="rounded-[6px] bg-surface px-1.5 py-0.5 font-sans font-bold">↑↓</kbd> Navigate
          </span>
          <span className="flex items-center gap-1">
            <kbd className="rounded-[6px] bg-surface px-1.5 py-0.5 font-sans font-bold">↵</kbd> Select
          </span>
        </div>
        <span className="tabular">{flat.length} results</span>
      </div>
    </>
  );
}

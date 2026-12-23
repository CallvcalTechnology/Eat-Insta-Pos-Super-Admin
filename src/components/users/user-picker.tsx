'use client';

// Finds one user by name or email, for a form that needs an account we have. The search runs on the
// server (Combobox filters a list it already holds); the list keeps one height, so the form under it
// never moves while results come and go.

import * as React from 'react';
import { UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { OPTION_HIGHLIGHT_ON, OPTION_ROW } from '@/components/ui/option-highlight';
import { Skeleton } from '@/components/ui/skeleton';
import type { UserSummary } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { displayText } from '@/lib/format';
import { useUsers } from '@/lib/hooks/business-management';
import { useDebounced } from '@/lib/hooks/debounce';
import { cn } from '@/lib/utils';

export type PickedUser = Pick<UserSummary, 'id' | 'name' | 'email'>;

const SHOWN = 8;

/** Whose form it is, once chosen. */
export function PickedUserCard({ user, onChange }: { user: PickedUser; onChange?: () => void }) {
  return (
    <div className="flex items-center gap-2.5 rounded-[10px] border border-border bg-surface-muted px-3 py-2">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft text-primary">
        <UserRound size={15} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-fg">{displayText(user.name)}</p>
        <p className="truncate text-[11.5px] text-fg-muted">{displayText(user.email)}</p>
      </div>
      {onChange ? (
        <Button size="sm" onClick={onChange}>
          Change
        </Button>
      ) : null}
    </div>
  );
}

export function UserPicker({ id, invalid, onPick }: { id: string; invalid?: boolean; onPick: (user: PickedUser) => void }) {
  const [text, setText] = React.useState('');
  const [active, setActive] = React.useState(0);
  const q = useDebounced(text.trim());
  const query = useUsers({ q: q || undefined, status: 'ACTIVE', page: 1, limit: SHOWN });
  // Until the answer for this very text is here, Enter must not choose from the one before.
  const settled = q === text.trim() && !query.isPlaceholderData && !query.isLoading;
  const users = query.data?.items ?? [];
  const listId = `${id}-list`;
  const optionId = (i: number) => `${id}-option-${i}`;

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (users.length > 0) setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : users.length - 1)) % users.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const user = users[active];
      if (settled && user) onPick(user);
    }
  }

  return (
    <div className="space-y-2">
      <Input
        id={id}
        role="combobox"
        aria-expanded
        aria-controls={listId}
        aria-activedescendant={users.length > 0 ? optionId(active) : undefined}
        aria-invalid={invalid}
        autoFocus
        autoComplete="off"
        value={text}
        maxLength={120}
        placeholder="Search name or email…"
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
      />
      <div className={cn('h-[168px] overflow-y-auto rounded-[10px] border border-border p-1', !settled && !query.isLoading && 'opacity-60')}>
        {query.isLoading ? (
          <div role="status" aria-label="Loading users…" className="space-y-1">
            {[64, 48, 72].map((w) => (
              <div key={w} className="flex h-[46px] flex-col justify-center gap-1.5 px-3">
                <Skeleton className="h-3" style={{ width: `${w}%` }} />
                <Skeleton className="h-2.5" style={{ width: `${w - 14}%` }} />
              </div>
            ))}
          </div>
        ) : query.isError ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-3 text-center text-[12.5px] text-fg-muted">
            {describeError(query.error)}
            <Button size="sm" onClick={() => void query.refetch()}>
              Try again
            </Button>
          </div>
        ) : users.length === 0 ? (
          <p className="flex h-full items-center justify-center px-3 text-center text-[12.5px] text-fg-muted">
            {q ? 'No active user matches. Add them as a new owner.' : 'No users yet. Add a new owner.'}
          </p>
        ) : (
          <ul id={listId} role="listbox" aria-label="Matches">
            {users.map((u, i) => (
              <li
                key={u.id}
                id={optionId(i)}
                role="option"
                aria-selected={i === active}
                className={cn(OPTION_ROW, 'cursor-pointer rounded-md px-3 py-1.5', i === active && OPTION_HIGHLIGHT_ON)}
                onMouseMove={() => setActive(i)}
                onClick={() => onPick(u)}
              >
                <span className="block truncate text-[13px] font-semibold">{displayText(u.name)}</span>
                <span className="block truncate text-[11.5px] text-fg-muted">{displayText(u.email)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

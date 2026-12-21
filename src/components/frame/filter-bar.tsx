'use client';

/**
 * FilterBar: the one toolbar over a list (Callvcal super admin's FilterBar.jsx). The search is on
 * the left; every filter sits behind one "Filters" button; the page's actions are last.
 */

import * as React from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FilterGroup {
  label: string;
  value: string;
  /** The choice that filters nothing. */
  none: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<{ value: string; label: string }>;
}

export interface SearchBox {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
}

/** The strip every bar under the top bar shares. */
export function PageBar({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3', className)}
      {...props}
    />
  );
}

export function FilterBar({
  search,
  beside,
  filters = [],
  actions,
}: {
  search?: SearchBox;
  beside?: React.ReactNode;
  filters?: FilterGroup[];
  actions?: React.ReactNode;
}) {
  return (
    <PageBar data-frame="list-toolbar">
      <div className="flex flex-wrap items-center gap-2">
        {search ? (
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
            <input
              value={search.value}
              onChange={(e) => search.onChange(e.target.value)}
              placeholder={search.placeholder}
              aria-label={search.label}
              className="h-9 w-[260px] max-w-full rounded-[10px] border border-border bg-surface-muted pl-9 pr-3 text-[13px] text-fg outline-none placeholder:text-fg-subtle focus:border-primary focus:bg-surface focus:ring-2 focus:ring-brand-200"
            />
          </div>
        ) : null}
        {beside}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {filters.length > 0 ? <Filters filters={filters} /> : null}
        {actions}
      </div>
    </PageBar>
  );
}

function Filters({ filters }: { filters: FilterGroup[] }) {
  const [open, setOpen] = React.useState(false);
  const count = filters.filter((f) => f.value !== f.none).length;
  const lit = count > 0 || open;
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        className={cn(
          'flex h-9 items-center gap-1.5 rounded-[10px] border px-3 text-[13px] font-semibold transition',
          lit ? 'border-primary-border bg-primary-soft text-primary' : 'border-border bg-surface text-fg hover:bg-surface-muted',
        )}
      >
        <SlidersHorizontal size={14} />
        Filters
        {count > 0 ? (
          <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-fg">
            {count}
          </span>
        ) : null}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          aria-label="Filters"
          className="scroll-thin animate-pop z-50 max-h-[var(--radix-popover-content-available-height)] w-[300px] overflow-y-auto rounded-[14px] border border-border bg-surface p-4 shadow-elev-3 outline-none"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[13px] font-bold text-fg">Filters</span>
            <div className="flex items-center gap-2">
              {count > 0 ? (
                <button
                  type="button"
                  onClick={() => filters.forEach((f) => f.onChange(f.none))}
                  className="text-[12px] font-semibold text-primary hover:underline"
                >
                  Clear all
                </button>
              ) : null}
              <Popover.Close aria-label="Close filters" className="rounded-[8px] p-1 text-fg-subtle hover:bg-surface-muted">
                <X size={14} />
              </Popover.Close>
            </div>
          </div>
          <div className="space-y-4">
            {filters.map((f) => (
              <div key={f.label}>
                <p className="mb-1.5 text-[11.5px] font-semibold text-fg-muted">{f.label}</p>
                <div role="tablist" aria-label={f.label} className="flex flex-wrap items-center gap-1.5">
                  {f.options.map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      role="tab"
                      aria-selected={o.value === f.value}
                      onClick={() => f.onChange(o.value)}
                      className={cn(
                        'rounded-full border px-3 py-1.5 text-[12px] font-semibold transition',
                        o.value === f.value
                          ? 'border-primary-border bg-primary-soft text-primary'
                          : 'border-border bg-surface text-fg-muted hover:bg-surface-muted',
                      )}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

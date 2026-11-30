// From pos-business ee9e134; keep in step.
'use client';

/**
 * Combobox — a searchable picker, single or multiple.
 *
 * Needed wherever the list is too long to scroll comfortably: cuisine tags
 * (50+), taxes, categories in a large menu, suggested items. A plain Select
 * is right for short fixed lists; this is right once the user would rather
 * type than hunt.
 *
 * Multi mode keeps chosen values as removable chips in the trigger, so the
 * current selection is readable without opening the list.
 */

import * as React from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { OPTION_HIGHLIGHT_ON, OPTION_ROW } from './option-highlight';
import { cn } from '@/lib/utils';

export interface ComboOption {
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
}

interface Base {
  options: ReadonlyArray<ComboOption>;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  /** Points at the field's validation message, so it is read with the field. */
  'aria-describedby'?: string;
  /** Offer "Create <query>" when the typed text matches nothing. */
  onCreate?: (label: string) => void;
  createLabel?: (q: string) => string;
}

type SingleProps = Base & { multiple?: false; value: string | null; onChange: (v: string | null) => void };
type MultiProps = Base & { multiple: true; value: string[]; onChange: (v: string[]) => void };
export type ComboboxProps = SingleProps | MultiProps;

/**
 * Fold a label and a query onto the same key.
 *
 * NFKD splits "é" into "e" + a combining acute, which is only half the job: the
 * mark stays in the string, so "Cafés" still did not match a typed "cafes" and
 * the option was unreachable for anyone without that key. Dropping the marks
 * after the split is what makes the two comparable.
 */
const norm = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').trim();

export function Combobox(props: ComboboxProps) {
  const {
    options,
    placeholder = 'Select…',
    searchPlaceholder = 'Search…',
    emptyText = 'Nothing matches.',
    disabled,
    invalid,
    className,
    id,
    onCreate,
    createLabel = (q) => `Create “${q}”`,
  } = props;

  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState('');
  const [active, setActive] = React.useState(0);
  const listRef = React.useRef<HTMLDivElement>(null);
  // Stable per instance, so the input can point at the listbox and the active
  // option by id — a detached listbox is announced by nothing without them.
  const listboxId = React.useId();
  const optionId = (i: number) => `${listboxId}-o${i}`;
  // "Search countries…" is the right placeholder and the wrong name — a name
  // does not end mid-sentence.
  const searchLabel = searchPlaceholder.replace(/(?:\.\.\.|…)\s*$/, '');

  const selected = props.multiple ? props.value : props.value ? [props.value] : [];
  const byValue = React.useMemo(() => new Map(options.map((o) => [o.value, o])), [options]);

  const filtered = React.useMemo(() => {
    if (!q.trim()) return options;
    const n = norm(q);
    return options.filter((o) => norm(o.label).includes(n));
  }, [options, q]);

  const exact = React.useMemo(
    () => options.some((o) => norm(o.label) === norm(q)),
    [options, q],
  );
  const showCreate = Boolean(onCreate && q.trim() && !exact);
  const rowCount = filtered.length + (showCreate ? 1 : 0);

  // Move the highlight when the query or open state changes. Done during
  // render so the first paint of a new list already highlights the right row.
  //
  // Opening highlights the CURRENT SELECTION, not row 0. Highlighting row 0
  // meant a keyboard user could not reopen the picker to look at their answer:
  // with Country = India, Enter (open) then Enter (choose) silently replaced it
  // with Afghanistan.
  const [seen, setSeen] = React.useState({ q, open });
  if (seen.q !== q || seen.open !== open) {
    setSeen({ q, open });
    const current = filtered.findIndex((o) => selected.includes(o.value));
    setActive(current === -1 ? 0 : current);
  }

  function choose(value: string) {
    if (props.multiple) {
      const next = props.value.includes(value)
        ? props.value.filter((v) => v !== value)
        : [...props.value, value];
      props.onChange(next);
      setQ('');
    } else {
      // Re-picking the row that is already selected CONFIRMS it; it does not
      // clear the field. Treating it as a toggle meant an owner who reopened
      // Country to check their answer and clicked India emptied both Country
      // and the State that depends on it, with no warning. The reference
      // (FloatingSelect.jsx) has always just called onChange(option.value).
      // A caller that needs a clear should offer an explicit "Any"/"None" row.
      props.onChange(value);
      // Closing by setting the prop does not run Popover's onOpenChange, so the
      // query has to be cleared here too — otherwise reopening the list shows it
      // still filtered by the last search (visible on the 250-country picker in
      // onboarding: pick India, reopen, and only India is listed).
      setQ('');
      setOpen(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (rowCount === 0) return;
      setActive((i) => (e.key === 'ArrowDown' ? (i + 1) % rowCount : (i - 1 + rowCount) % rowCount));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (showCreate && active === filtered.length) {
        onCreate!(q.trim());
        setQ('');
        return;
      }
      const o = filtered[active];
      if (o && !o.disabled) choose(o.value);
    } else if (e.key === 'Backspace' && !q && props.multiple && props.value.length) {
      props.onChange(props.value.slice(0, -1));
    }
  }

  React.useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  return (
    <Popover.Root open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQ(''); }}>
      <Popover.Trigger asChild>
        <button
          type="button"
          id={id}
          disabled={disabled}
          aria-label={props['aria-label']}
          aria-labelledby={props['aria-labelledby']}
          // The collapsed combobox. A plain `button` does not support
          // aria-invalid (and would not say "combobox" either), so the role is
          // explicit — the same role Radix's own select trigger carries. That
          // is what gives the invalid state, the expanded state and the link to
          // the listbox somewhere valid to live.
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          // Only while the listbox exists — pointing at a missing id is worse
          // than saying nothing.
          aria-controls={open ? listboxId : undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={props['aria-describedby']}
          className={cn(
            'flex min-h-9 w-full items-center gap-1.5 rounded-md border bg-surface px-2.5 py-1 text-left text-sm',
            'transition-colors outline-none hover:border-border-strong',
            'focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-brand-200',
            'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-fg-subtle',
            invalid ? 'border-danger' : 'border-border',
            className,
          )}
        >
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1 py-1">
            {selected.length === 0 ? (
              <span className="text-fg-subtle">{placeholder}</span>
            ) : props.multiple ? (
              selected.map((v) => (
                <span
                  key={v}
                  className="inline-flex items-center gap-1 rounded bg-primary-soft px-1.5 py-0.5 text-xs font-medium text-primary-soft-fg"
                >
                  {byValue.get(v)?.label ?? v}
                  {/* Reachable by keyboard: tabIndex 0 plus Enter/Space, since
                      a real <button> cannot be nested inside the trigger
                      button. Properly fixing the nesting means the trigger
                      stops being a <button> in multi mode — worth doing when a
                      multi caller actually appears. */}
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label={`Remove ${byValue.get(v)?.label ?? v}`}
                    className="rounded-full p-0.5 hover:bg-brand-200 focus-visible:ring-2 focus-visible:ring-brand-200"
                    onClick={(e) => {
                      e.stopPropagation();
                      props.onChange(props.value.filter((x) => x !== v));
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return;
                      e.preventDefault();
                      e.stopPropagation();
                      props.onChange(props.value.filter((x) => x !== v));
                    }}
                  >
                    <X className="size-3" />
                  </span>
                </span>
              ))
            ) : (
              <span className="truncate">{byValue.get(selected[0])?.label ?? selected[0]}</span>
            )}
          </span>
          <ChevronDown className="size-4 shrink-0 text-fg-subtle" />
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="animate-pop z-50 w-[var(--radix-popover-trigger-width)] overflow-hidden rounded-lg border border-border bg-surface shadow-elev-3"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).querySelector('input')?.focus();
          }}
        >
          <div className="flex items-center gap-2 border-b border-border px-2.5">
            <Search className="size-4 shrink-0 text-fg-subtle" />
            {/* The filter box, and the element that actually holds focus while
                the list is open — so aria-activedescendant has to be here, not
                on the trigger, or nothing is announced as the highlight moves.
                A textbox supports both of these; it is NOT a second combobox,
                the trigger above is the combobox. */}
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={searchPlaceholder}
              aria-autocomplete="list"
              aria-controls={listboxId}
              aria-activedescendant={rowCount > 0 ? optionId(active) : undefined}
              // Its own name, NOT the field's: while the list was open both the
              // trigger and this box were called "Country *", so "the Country
              // combobox" was ambiguous to a screen reader and to a test.
              aria-label={searchLabel}
              className="h-9 w-full bg-transparent text-sm outline-none placeholder:text-fg-subtle"
            />
          </div>
          <div id={listboxId} ref={listRef} className="scroll-thin max-h-64 overflow-y-auto p-1" role="listbox">
            {filtered.length === 0 && !showCreate ? (
              <p className="px-2.5 py-6 text-center text-sm text-fg-subtle">{emptyText}</p>
            ) : null}
            {filtered.map((o, i) => {
              const on = selected.includes(o.value);
              return (
                <div
                  key={o.value}
                  id={optionId(i)}
                  role="option"
                  aria-selected={on}
                  data-active={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => !o.disabled && choose(o.value)}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-sm',
                    // The fill alone is 1.12:1 against white — a keyboard user
                    // arrowing down this list saw nothing move. The shared
                    // treatment adds the bar that carries it.
                    OPTION_ROW,
                    i === active && OPTION_HIGHLIGHT_ON,
                    o.disabled && 'pointer-events-none text-fg-subtle',
                  )}
                >
                  <span className={cn('flex size-4 shrink-0 items-center justify-center', !on && 'opacity-0')}>
                    <Check className="size-4 text-primary" />
                  </span>
                  <span className="truncate">{o.label}</span>
                  {o.hint ? <span className="ml-auto text-xs text-fg-subtle">{o.hint}</span> : null}
                </div>
              );
            })}
            {showCreate ? (
              <div
                id={optionId(filtered.length)}
                role="option"
                aria-selected={false}
                data-active={active === filtered.length}
                onMouseEnter={() => setActive(filtered.length)}
                onClick={() => {
                  onCreate!(q.trim());
                  setQ('');
                }}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium text-primary',
                  OPTION_ROW,
                  active === filtered.length && OPTION_HIGHLIGHT_ON,
                )}
              >
                <span className="flex size-4 items-center justify-center text-base leading-none">+</span>
                {createLabel(q.trim())}
              </div>
            ) : null}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

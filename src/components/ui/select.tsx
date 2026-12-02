// From pos-business ee9e134, changed for the admin: Callvcal super admin's sizes and corners (the colours are ours). Keep the rest in step.
'use client';

/**
 * Select — replaces the native <select>, which is the single most visible
 * reason the app read as unstyled: a native control takes the OS's font,
 * metrics and chevron, so it never matches anything around it.
 *
 * Built on Radix so keyboard behaviour (type-ahead, Home/End, Esc, arrow
 * navigation) and the focus trap are correct rather than re-invented.
 *
 * Two ways in:
 *   <Select value={v} onValueChange={set} options={[{value,label}]} />
 *   <Select value={v} onValueChange={set}><SelectItem …/></Select>
 * The options prop covers the common case without a child for every row.
 */

import * as React from 'react';
import * as RS from '@radix-ui/react-select';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { OPTION_HIGHLIGHT_RADIX, OPTION_ROW } from './option-highlight';

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
  /** Renders a small colour dot before the label — diet marks, channels. */
  dot?: string;
}

export interface SelectProps {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  options?: ReadonlyArray<SelectOption>;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  /** Matches Input sizing so a Select and an Input can sit on one row. */
  size?: 'sm' | 'md';
  className?: string;
  contentClassName?: string;
  id?: string;
  name?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  children?: React.ReactNode;
}

const triggerBase =
  'inline-flex w-full items-center justify-between gap-2 rounded-[10px] border bg-surface text-left text-[13px] ' +
  'text-fg transition-colors outline-none ' +
  'data-[placeholder]:text-fg-subtle ' +
  'hover:border-border-strong ' +
  'focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-brand-200 ' +
  'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-fg-subtle disabled:hover:border-border';

export function Select({
  value,
  defaultValue,
  onValueChange,
  options,
  placeholder = 'Select…',
  disabled,
  invalid,
  size = 'md',
  className,
  contentClassName,
  id,
  name,
  children,
  ...aria
}: SelectProps) {
  return (
    <RS.Root value={value} defaultValue={defaultValue} onValueChange={onValueChange} disabled={disabled} name={name}>
      <RS.Trigger
        id={id}
        {...aria}
        // The trigger IS the control, so the invalid state has to be on it.
        // Without this a failed submit painted the border red and told a
        // screen-reader user nothing at all.
        aria-invalid={invalid || undefined}
        className={cn(
          triggerBase,
          size === 'sm' ? 'h-8 px-2.5' : 'h-9 px-3',
          invalid ? 'border-danger focus-visible:border-danger focus-visible:ring-danger-border' : 'border-border',
          className,
        )}
      >
        <RS.Value placeholder={placeholder} />
        <RS.Icon asChild>
          <ChevronDown className="size-4 shrink-0 text-fg-subtle" />
        </RS.Icon>
      </RS.Trigger>

      <RS.Portal>
        <RS.Content
          position="popper"
          sideOffset={6}
          className={cn(
            'animate-pop z-50 max-h-[min(22rem,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)]',
            'overflow-hidden rounded-lg border border-border bg-surface shadow-elev-3',
            contentClassName,
          )}
        >
          <RS.ScrollUpButton className="flex h-6 items-center justify-center text-fg-subtle">
            <ChevronUp className="size-4" />
          </RS.ScrollUpButton>
          <RS.Viewport className="scroll-thin max-h-[20rem] overflow-y-auto p-1">
            {options?.map((o) => (
              <SelectItem key={o.value} value={o.value} disabled={o.disabled} hint={o.hint} dot={o.dot}>
                {o.label}
              </SelectItem>
            ))}
            {children}
          </RS.Viewport>
          <RS.ScrollDownButton className="flex h-6 items-center justify-center text-fg-subtle">
            <ChevronDown className="size-4" />
          </RS.ScrollDownButton>
        </RS.Content>
      </RS.Portal>
    </RS.Root>
  );
}

export function SelectItem({
  value,
  children,
  disabled,
  hint,
  dot,
  className,
}: {
  value: string;
  children: React.ReactNode;
  disabled?: boolean;
  hint?: string;
  dot?: string;
  className?: string;
}) {
  return (
    <RS.Item
      value={value}
      disabled={disabled}
      className={cn(
        'relative flex cursor-pointer select-none items-center gap-2 rounded-md py-1.5 pl-2.5 pr-8 text-sm outline-none',
        OPTION_ROW,
        OPTION_HIGHLIGHT_RADIX,
        'data-[state=checked]:font-medium',
        'data-[disabled]:pointer-events-none data-[disabled]:text-fg-subtle',
        className,
      )}
    >
      {dot ? <span className="size-2 shrink-0 rounded-full" style={{ background: dot }} aria-hidden /> : null}
      <RS.ItemText>{children}</RS.ItemText>
      {hint ? <span className="ml-auto text-xs text-fg-subtle">{hint}</span> : null}
      <RS.ItemIndicator className="absolute right-2 flex items-center">
        <Check className="size-4 text-primary" />
      </RS.ItemIndicator>
    </RS.Item>
  );
}

export function SelectGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <RS.Group>
      <RS.Label className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">
        {label}
      </RS.Label>
      {children}
    </RS.Group>
  );
}

export function SelectSeparator() {
  return <RS.Separator className="my-1 h-px bg-border" />;
}

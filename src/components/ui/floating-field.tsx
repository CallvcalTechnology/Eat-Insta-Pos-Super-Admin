// From pos-business ee9e134; keep in step.
'use client';

/**
 * Floating-label controls.
 *
 * The field anatomy ported from Callvcal_partner_web (`LoginForm.jsx` and
 * `FloatingSelect.jsx`): a 46px rounded field whose label sits inside while it
 * is empty and rides up onto the border once it has focus or content. That is
 * the part worth keeping — it removes a whole row of label text above every
 * field, which is what lets a long form read as uncluttered.
 *
 * `src/app/login/page.tsx` still carries a private copy of the input half of
 * this (it was the first screen ported). Switching it over is a small change —
 * its local `onChange: (v: string) => void` becomes a native
 * `onChange={(e) => set(e.target.value)}` — and is left out of this round on
 * purpose: it is a visual change to a screen nobody asked to have changed.
 *
 * `FloatingSelect` / `FloatingCombobox` deliberately do not re-implement a
 * listbox. They put the same label on `@/components/ui/select` and
 * `@/components/ui/combobox`, because the native <select> was removed from this
 * app on purpose — see the note at the foot of `ui/input.tsx`.
 */

import * as React from 'react';
import { Select, type SelectOption } from '@/components/ui/select';
import { Combobox, type ComboOption } from '@/components/ui/combobox';
import { cn } from '@/lib/utils';

/* ── shared geometry ─────────────────────────────────────────────────────── */

/** The frame carries the border and the focus ring; the control inside is bare,
 *  so a field with a prefix addon focuses as one thing. Never `overflow-hidden`
 *  here: the floated label sits half outside the top edge. */
const FRAME = 'flex h-[46px] w-full items-stretch rounded-[12px] border transition-all duration-150';

/**
 * Focusing an invalid field keeps it red. Switching to the brand ring there
 * reads as "fixed" while the message underneath still says it is not.
 *
 * The soft danger fill is not decoration: a red border alone is a 1px cue that
 * colour-blind users and anyone glancing at the page will miss, and it is what
 * the reference uses too (`border-red-300 bg-red-50/30`). It also means the
 * invalid state survives a stylesheet that happens to outrank `border-danger`.
 */
const FRAME_OK = 'border-border bg-surface hover:border-border-strong focus-within:border-primary focus-within:ring-2 focus-within:ring-brand-200';
const FRAME_BAD = 'border-danger bg-danger-soft focus-within:border-danger focus-within:ring-2 focus-within:ring-danger-border';

// A floated label punches a hole in the border by painting the field's own
// background behind itself — so the colour it paints has to BE the field's
// current fill, and it is applied only when floated. At rest the label sits
// inside the field, where any box shows as a smear on a muted or disabled fill.
const LABEL_BASE = 'pointer-events-none absolute left-3 px-1 transition-all duration-150';
const LABEL_REST = 'top-1/2 -translate-y-1/2 text-[13px]';
const LABEL_UP = 'top-0 -translate-y-1/2 text-[11px] font-[600]';

/**
 * The fill the floated label paints over the border.
 *
 * `bg-surface` on an invalid field is a white rectangle sitting in the middle
 * of a red-filled one — clearly visible on the first screen a new owner sees,
 * because an empty submit floats and reddens the label of every picker it
 * focuses. It has to track `FRAME_BAD`'s fill instead.
 */
const labelFill = (invalid?: boolean) => (invalid ? 'bg-danger-soft' : 'bg-surface');

/** Addon slots (https:// prefix, a dial-code picker, a trailing icon). */
const ADDON =
  'flex shrink-0 items-center gap-1.5 border-border bg-surface-muted px-3 text-[13px] font-[600] text-fg-muted select-none';

/* ── text field ──────────────────────────────────────────────────────────── */

export interface FloatingFieldProps
  // `prefix` is an RDFa global attribute in React's DOM typings (a string), so
  // it has to be dropped before being redefined as a node.
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'placeholder' | 'id' | 'prefix'> {
  id: string;
  label: string;
  invalid?: boolean;
  /** Left addon inside the frame — plain text, or an interactive picker. */
  prefix?: React.ReactNode;
  /** Right addon inside the frame — usually an icon. */
  suffix?: React.ReactNode;
  frameClassName?: string;
}

export const FloatingField = React.forwardRef<HTMLInputElement, FloatingFieldProps>(
  function FloatingField({ id, label, invalid, prefix, suffix, className, frameClassName, ...props }, ref) {
    return (
      <div className={cn(FRAME, invalid ? FRAME_BAD : FRAME_OK, frameClassName)}>
        {prefix ? <span className={cn(ADDON, 'rounded-l-[12px] border-r')}>{prefix}</span> : null}

        <div className="relative flex min-w-0 flex-1">
          <input
            ref={ref}
            id={id}
            name={props.name ?? id}
            // A space, not the label: the label element is the visible one, and
            // :placeholder-shown is what drives the animation.
            placeholder=" "
            aria-invalid={invalid || undefined}
            className={cn(
              'peer h-full w-full min-w-0 bg-transparent px-3 text-[14px] text-fg outline-none',
              'placeholder:text-transparent',
              'disabled:cursor-not-allowed disabled:text-fg-subtle',
              className,
            )}
            {...props}
          />
          <label
            htmlFor={id}
            className={cn(
              LABEL_BASE,
              LABEL_REST,
              invalid ? 'text-danger' : 'text-fg-subtle',
              'peer-focus:top-0 peer-focus:text-[11px] peer-focus:font-[600]',
              invalid ? 'peer-focus:bg-danger-soft' : 'peer-focus:bg-surface',
              invalid ? 'peer-focus:text-danger' : 'peer-focus:text-primary',
              'peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:font-[600]',
              invalid
                ? 'peer-[:not(:placeholder-shown)]:bg-danger-soft'
                : 'peer-[:not(:placeholder-shown)]:bg-surface',
              invalid ? null : 'peer-[:not(:placeholder-shown)]:text-fg-muted',
            )}
          >
            {label}
          </label>
        </div>

        {suffix ? <span className={cn(ADDON, 'rounded-r-[12px] bg-transparent pl-0 pr-3.5')}>{suffix}</span> : null}
      </div>
    );
  },
);

/* ── the label for button-based controls ─────────────────────────────────── */

/**
 * A select or combobox trigger is a <button>, which `<label for>` cannot
 * label, so this is a decorative <span> and the control itself carries
 * `aria-label`. `pointer-events-none` lets the click fall through to the
 * trigger underneath, so it still behaves like a label.
 */
function FloatingLabel({ label, active, invalid }: { label: string; active: boolean; invalid?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        LABEL_BASE,
        active ? LABEL_UP : LABEL_REST,
        active && labelFill(invalid),
        invalid ? 'text-danger' : active ? 'text-fg-muted' : 'text-fg-subtle',
        // Not yet filled but focused → float it anyway, matching the input.
        // An invalid field stays red while focused: a brand-coloured label on
        // a red field reads as half-fixed.
        !active &&
          'group-focus-within:top-0 group-focus-within:-translate-y-1/2 group-focus-within:text-[11px] group-focus-within:font-[600]',
        !active && (invalid ? 'group-focus-within:bg-danger-soft' : 'group-focus-within:bg-surface'),
        !active && (invalid ? 'group-focus-within:text-danger' : 'group-focus-within:text-primary'),
      )}
    >
      {label}
    </span>
  );
}

/* ── select ──────────────────────────────────────────────────────────────── */

export interface FloatingSelectProps {
  id: string;
  label: string;
  options: ReadonlyArray<SelectOption>;
  /** '' means nothing chosen — Radix shows the placeholder and stays controlled. */
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
  'aria-describedby'?: string;
}

export function FloatingSelect({
  id,
  label,
  options,
  value,
  onChange,
  invalid,
  disabled,
  className,
  'aria-describedby': describedBy,
}: FloatingSelectProps) {
  return (
    <div className="group relative w-full">
      <Select
        id={id}
        aria-label={label}
        aria-describedby={describedBy}
        value={value}
        onValueChange={onChange}
        options={options}
        disabled={disabled}
        invalid={invalid}
        // Blank, because the floating label is the placeholder here.
        placeholder=" "
        // `disabled:` spelled out as well, because the trigger's own
        // `disabled:bg-surface-muted` is a more specific selector and used to
        // win: `businessSubType` and `state` are both disabled AND invalid
        // after an empty submit, so they were the only invalid fields in the
        // form left with nothing but a 1px red border — the exact cue the
        // comment at the top of this file says is not enough on its own.
        className={cn('h-[46px] rounded-[12px] px-4 text-[14px]', invalid && 'bg-danger-soft disabled:bg-danger-soft', className)}
      />
      <FloatingLabel label={label} active={Boolean(value)} invalid={invalid} />
    </div>
  );
}

/* ── combobox (searchable) ───────────────────────────────────────────────── */

export interface FloatingComboboxProps {
  id: string;
  label: string;
  options: ReadonlyArray<ComboOption>;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  emptyText?: string;
  searchPlaceholder?: string;
  className?: string;
  'aria-describedby'?: string;
}

export function FloatingCombobox({
  id,
  label,
  options,
  value,
  onChange,
  invalid,
  disabled,
  emptyText,
  searchPlaceholder,
  className,
  'aria-describedby': describedBy,
}: FloatingComboboxProps) {
  return (
    <div className="group relative w-full">
      <Combobox
        id={id}
        aria-label={label}
        aria-describedby={describedBy}
        options={options}
        value={value || null}
        onChange={(v) => onChange(v ?? '')}
        disabled={disabled}
        invalid={invalid}
        emptyText={emptyText}
        searchPlaceholder={searchPlaceholder}
        placeholder=" "
        // `disabled:` spelled out as well, because the trigger's own
        // `disabled:bg-surface-muted` is a more specific selector and used to
        // win: `businessSubType` and `state` are both disabled AND invalid
        // after an empty submit, so they were the only invalid fields in the
        // form left with nothing but a 1px red border — the exact cue the
        // comment at the top of this file says is not enough on its own.
        className={cn('min-h-[46px] rounded-[12px] px-4 text-[14px]', invalid && 'bg-danger-soft disabled:bg-danger-soft', className)}
      />
      <FloatingLabel label={label} active={Boolean(value)} invalid={invalid} />
    </div>
  );
}

/* ── error text ──────────────────────────────────────────────────────────── */

/** The id of a field's message, so the control can point at it. */
export const fieldErrorId = (fieldId: string) => `${fieldId}-error`;

/** One shape for a field's validation message, under the field. */
export function FieldError({ id, children }: { id?: string; children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1.5 px-1 text-[12px] font-[500] text-danger">
      {children}
    </p>
  );
}

/**
 * A field plus its message.
 *
 * The message is wired to the control with `aria-describedby` here rather than
 * at every call site, because doing it by hand is exactly the sort of thing
 * that gets left off one field in fifteen. Red text that nothing points at is
 * invisible to a screen-reader user: the control announces "required, blank"
 * and never says why.
 */
export function FloatingRow({
  fieldId,
  error,
  children,
}: {
  /** The id of the control inside — must match, or the link does nothing. */
  fieldId: string;
  error?: string;
  children: React.ReactNode;
}) {
  const errorId = fieldErrorId(fieldId);

  // APPENDED, not assigned: a control that already describes itself (a hint, a
  // character counter) kept that reference and gained this one. Overwriting it
  // silently removed help text the moment a field went invalid.
  //
  // Guarded, because `children` is only typed as a node: a fragment or a
  // conditional `null` cannot carry a prop, and cloning null throws. Such a
  // child is passed through and the message still renders — unlinked, which is
  // a worse outcome than no message but a better one than a blank screen.
  let control = children;
  if (error && React.isValidElement<{ 'aria-describedby'?: string }>(children)) {
    const own = children.props['aria-describedby'];
    control = React.cloneElement(children, {
      'aria-describedby': own ? `${own} ${errorId}` : errorId,
    });
  }

  return (
    <div className="min-w-0">
      {control}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}

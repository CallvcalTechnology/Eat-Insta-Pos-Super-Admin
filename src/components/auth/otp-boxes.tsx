// From pos-business ee9e134; keep in step.
'use client';

/**
 * The six-box one-time-code input. There is exactly ONE of these.
 *
 * The reference app (Callvcal_partner_web) has four near-identical copies —
 * `OtpModal`, `PhoneVerifyModal`, `OtpStepInline` inside `UnifiedAuthForm`, and
 * a fourth in its hero section — which is why its boxes behave differently
 * depending on which one you happen to open.
 *
 * Behaviour copied from the reference, deliberately:
 *   · a digit advances to the next box
 *   · arrow keys move without changing anything
 *   · a six-digit paste lands across all six boxes
 *   · `inputMode="numeric"` so phones show the number pad
 *
 * Behaviour that differs, deliberately:
 *   · Backspace in an empty box moves back AND clears that digit. The
 *     reference moves back and leaves the digit sitting there, so a visitor
 *     correcting a typo has to press it twice per box.
 *   · auto-submit happens in the handler that produced the sixth digit, not in
 *     an effect watching the value. `react-hooks/set-state-in-effect` forbids
 *     the effect, and the effect is also what makes the reference re-submit a
 *     code on re-renders it has nothing to do with.
 *
 * `autoComplete="one-time-code"` is on the first box only — that is what iOS
 * and Android offer the SMS code to. Both platforms may hand over all six
 * digits at once, so `onChange` treats any multi-digit value as a paste.
 */

import * as React from 'react';
import { cn } from '@/lib/utils';

export const OTP_LENGTH = 6;

export interface OtpBoxesHandle {
  /** Put the caret back in the first box — used after a wrong code is wiped. */
  focusFirst: () => void;
}

export interface OtpBoxesProps {
  /** The digits entered so far, left-packed, 0–6 of them. The parent owns it. */
  value: string;
  onChange: (next: string) => void;
  /** Fired the moment the sixth digit arrives, however it arrived. */
  onComplete: (code: string) => void;
  /** Names the group for a screen reader; the boxes themselves are unlabelled. */
  label: string;
  invalid?: boolean;
  disabled?: boolean;
  /** Id of the message describing the group (the error, or the dev hint). */
  describedBy?: string;
  autoFocus?: boolean;
}

const BOX =
  'h-[52px] w-[44px] rounded-[12px] border text-center text-[20px] font-[700] tabular outline-none transition-all duration-150 ' +
  'focus:border-primary focus:ring-2 focus:ring-brand-200 disabled:cursor-not-allowed disabled:opacity-60';

export const OtpBoxes = React.forwardRef<OtpBoxesHandle, OtpBoxesProps>(function OtpBoxes(
  { value, onChange, onComplete, label, invalid, disabled, describedBy, autoFocus },
  ref,
) {
  const boxes = React.useRef<Array<HTMLInputElement | null>>([]);

  React.useImperativeHandle(
    ref,
    () => ({
      focusFirst: () => boxes.current[0]?.focus(),
    }),
    [],
  );

  const digits = React.useMemo(() => {
    const clean = value.replace(/\D/g, '').slice(0, OTP_LENGTH);
    return Array.from({ length: OTP_LENGTH }, (_, i) => clean[i] ?? '');
  }, [value]);

  const focusBox = (i: number) => {
    boxes.current[Math.max(0, Math.min(OTP_LENGTH - 1, i))]?.focus();
  };

  /** The single place a new value is published, so auto-submit cannot be missed. */
  const commit = (next: string, caret: number) => {
    onChange(next);
    focusBox(caret);
    if (next.length === OTP_LENGTH) onComplete(next);
  };

  /** Write `typed` starting at box `i`. One digit for a keystroke, six for a paste. */
  const insertAt = (i: number, typed: string) => {
    const incoming = typed.replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!incoming) return;
    // Clamped to the end of what is already there, so the value can never grow
    // a hole in the middle — the boxes render `value[i]`, and a hole would show
    // up as digits sliding left the moment an earlier box is cleared.
    const at = Math.min(i, value.length);
    const next = (value.slice(0, at) + incoming + value.slice(at + incoming.length)).slice(0, OTP_LENGTH);
    commit(next, at + incoming.length);
  };

  const onKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      // A digit here → clear it and stay. Empty → step back and clear that one.
      const target = digits[i] ? i : i - 1;
      if (target < 0) return;
      commit(value.slice(0, target) + value.slice(target + 1), target);
      return;
    }
    if (e.key === 'Delete') {
      e.preventDefault();
      if (!digits[i]) return;
      commit(value.slice(0, i) + value.slice(i + 1), i);
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focusBox(i - 1);
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      focusBox(i + 1);
    }
  };

  return (
    <div
      role="group"
      aria-label={label}
      aria-describedby={describedBy}
      className="flex justify-center gap-2"
    >
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={(el) => {
            boxes.current[i] = el;
          }}
          // `text`, not `number`: a number input brings spinners, accepts "e"
          // and "-", and drops the leading zero of a code like "012345".
          type="text"
          inputMode="numeric"
          // Only the first box is offered the SMS code; six fields all claiming
          // to be the one-time code is what makes autofill pick the wrong one.
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          value={digit}
          disabled={disabled}
          autoFocus={autoFocus && i === 0}
          aria-invalid={invalid || undefined}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => insertAt(i, e.target.value)}
          onKeyDown={(e) => onKeyDown(i, e)}
          onPaste={(e) => {
            e.preventDefault();
            insertAt(i, e.clipboardData.getData('text'));
          }}
          // `maxLength={1}` otherwise swallows a keystroke aimed at a box that
          // already holds a digit; selecting it on focus makes typing replace.
          onFocus={(e) => e.currentTarget.select()}
          className={cn(
            BOX,
            invalid
              ? 'border-danger bg-danger-soft text-danger focus:border-danger focus:ring-danger-border'
              : digit
                ? 'border-primary-border bg-primary-soft text-primary-soft-fg'
                : 'border-border bg-surface text-fg hover:border-border-strong',
          )}
        />
      ))}
    </div>
  );
});

// From pos-business ee9e134; keep in step.
'use client';

/**
 * The resend cooldown clock.
 *
 * WHY IT IS SHAPED LIKE THIS
 *
 * Two lint rules make the obvious spellings illegal, and both catch a real bug:
 *
 *   · `react-hooks/set-state-in-effect` — so the deadline cannot be seeded from
 *     an effect watching a prop. The reference app's countdown does exactly
 *     that (`useEffect(() => setTimeout(() => setCountdown(c => c - 1), 1000))`)
 *     and re-arms itself on every unrelated render of the card.
 *   · `react-hooks/purity` — so `Date.now()` cannot be read while rendering,
 *     which is the other usual way to build a clock.
 *
 * So the clock is started from an *event handler* (`start`, called right after
 * `/otp/start` answers), which is both allowed and the only moment that knows
 * the real deadline. `now` is stamped in the same call as the deadline, so the
 * first paint reads exactly `resendInSeconds` — seeding it from a `now` that
 * was captured at mount shows "00:37" for a 30-second cooldown if the visitor
 * spent seven seconds typing their number.
 *
 * The interval ticks four times a second so the displayed second never lags a
 * real one by more than 250ms, stops itself at the deadline, and is cleaned up
 * on unmount and on restart.
 */

import * as React from 'react';

interface Clock {
  /** `Date.now()` stamp the countdown ends at, or 0 for "not running". */
  deadline: number;
  now: number;
}

export interface Countdown {
  /** Whole seconds left, 0 when idle or finished. */
  secondsLeft: number;
  /** (Re)start the clock. Call from an event handler. */
  start: (seconds: number) => void;
}

/** `mm:ss`, as the resend row reads it out: "Resend OTP in 00:30". */
export function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function useCountdown(): Countdown {
  const [clock, setClock] = React.useState<Clock>({ deadline: 0, now: 0 });

  const start = React.useCallback((seconds: number) => {
    const now = Date.now();
    setClock({ now, deadline: now + Math.max(0, seconds) * 1000 });
  }, []);

  const { deadline } = clock;

  React.useEffect(() => {
    if (deadline <= 0) return;
    const id = setInterval(() => {
      const now = Date.now();
      // Guarded against a restart that happened between ticks: this interval
      // belongs to one deadline and must not write over a newer one.
      setClock((c) => (c.deadline === deadline ? { ...c, now } : c));
      if (now >= deadline) clearInterval(id);
    }, 250);
    return () => clearInterval(id);
  }, [deadline]);

  return {
    secondsLeft: deadline <= 0 ? 0 : Math.max(0, Math.ceil((deadline - clock.now) / 1000)),
    start,
  };
}

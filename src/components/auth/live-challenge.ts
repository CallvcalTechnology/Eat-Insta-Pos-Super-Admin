// From pos-business ee9e134; keep in step.
'use client';

// The one-time code the visitor is currently holding, kept where a remount can
// find it again.
//
// WHY THIS EXISTS
//
// `challengeId` used to live only in `MobileOtpPanel`'s state, and the method
// tabs unmount the panel they are leaving. So one accidental click on "Email"
// mid-flow threw away the id of the challenge whose SMS was already on the
// visitor's phone. Retyping the number could not recover it either: the server
// answers a second `/otp/start` inside the cooldown with `429 RATE_LIMITED`,
// which carries `resendInSeconds` but no `challengeId`. The code in their hand
// became untypeable for the rest of the cooldown. A page reload did the same
// thing, which is the likelier way to hit it.
//
// WHY SESSION STORAGE IS SAFE HERE
//
// None of this is a credential. The code itself is never stored — only the id
// of the challenge, the masked number and the expiry, all of which the server
// already sent to this browser, and none of which verifies anything without the
// six digits that arrived by SMS. It is `sessionStorage` rather than
// `localStorage` on purpose: it belongs to one tab and one sitting, and a
// half-finished sign-in has no business outliving the window.
//
// Every access is wrapped: storage throws in private mode and in a sandboxed
// frame, and a sign-in screen must not be the thing that breaks there.

import type { OtpStartResult } from '@/lib/api/types';

const KEY = 'pos.otpChallenge';

export interface LiveChallenge {
  result: OtpStartResult;
  /** National digits as the visitor typed them, so the field can be refilled. */
  phone: string;
  /** `Date.now()` the code stops working at. */
  expiresAt: number;
}

export function readLiveChallenge(): LiveChallenge | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveChallenge;
    // Shape-checked, not trusted: this is parsed JSON from storage, and a
    // half-written or hand-edited entry must not reach the form as a challenge.
    if (
      typeof parsed?.phone !== 'string' ||
      typeof parsed?.expiresAt !== 'number' ||
      typeof parsed?.result?.challengeId !== 'string'
    ) {
      return null;
    }
    if (parsed.expiresAt <= Date.now()) {
      clearLiveChallenge();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeLiveChallenge(result: OtpStartResult, phone: string): LiveChallenge {
  const live: LiveChallenge = {
    result,
    phone,
    expiresAt: Date.now() + Math.max(0, result.expiresInSeconds) * 1000,
  };
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(live));
  } catch {
    /* A sign-in that cannot cache still has to work. */
  }
  return live;
}

export function clearLiveChallenge(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

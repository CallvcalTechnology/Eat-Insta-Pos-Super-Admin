// From pos-business ee9e134 (src/components/auth/auth-screen.tsx), changed for the admin; keep the rest in step.
'use client';

/**
 * The admin's sign-in screen (EATINSTA_O1 plan, W1): pos-business's one auth
 * card, with Google as the way in (EATINSTA_O2_GOOGLE_ONLY_PLAN, G3;
 * O2-R1) and in sign-in mode only.
 *
 * - Google, and under it a passkey (pos-backend D93) for the few admins the
 *   server allows one. There is no one-time code and no email and
 *   password, so there are no method tabs either;
 * - there is no `/signup` route, no swap row and no name step: a platform admin
 *   is granted on the server (`npm run platform-admin -- grant`) or added in
 *   Admin Management, never made here;
 * - `signInOnly: true` goes with every exchange (O2-R7), so a Google account
 *   nobody has added is told so and nothing is created. An account that exists
 *   but is not an admin signs in and lands on the not-an-admin state
 *   (RequirePlatformAdmin);
 * - with no client id configured the card says so rather than showing a button
 *   with nothing behind it (`GoogleButton`, which owns that line too).
 *
 * A sign-in answer for someone with several businesses carries no access
 * token; `startSession` picks the first business before anything else.
 *
 * pos-business's notes follow.
 *
 * The card anatomy is the one already shipped on `/login`, taken in turn from
 * Callvcal_partner_web's login card: a 20px-radius card with the ambient
 * `--elev-3` shadow, a centred mark, a 28px/800 heading at `tracking-[-1px]`,
 * 46px fields with floating labels, and a 46px primary button wearing the
 * `--btn-glow` shadow. Nothing here is a new variant of it.
 */

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { UtensilsCrossed } from 'lucide-react';
import { restoreSession, safeNextPath, startSession } from '@/lib/api/client';
import type { Tokens } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { GoogleButton } from './google-button';
import { PasskeyButton } from './passkey-button';

const COPY = {
  heading: 'Eatinsta admin',
  sub: 'Sign in to manage Eatinsta',
} as const;

/* ── shared primitives ───────────────────────────────────────────────────── */

/** The one error shape on this screen. `role="alert"` so it is announced. */
export function AuthAlert({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-[13px] font-[500] text-danger">
      {children}
    </p>
  );
}

/**
 * Where a visitor lands once they have a session: the gated page they were
 * bounced off (`?next=`, sanitised), else /overview. The admin has no
 * onboarding, so every sign-in goes to the same place and the platform-admin
 * gate decides what it sees.
 *
 * The session is stored first (`startSession`, which may pick a business with
 * one refusal or one refresh). If that fails, `onError` gets the sentence to
 * show and the visitor stays here. `describeError` is what turns the failure
 * into that sentence: a refusal (no business) says why in the server's own
 * words, and a 5xx never shows the server's text (the websites' security
 * review, finding 8).
 */
export type FinishAuth = (tokens: Tokens) => void;

export function useFinishAuth(onError: (message: string) => void): FinishAuth {
  const router = useRouter();
  const params = useSearchParams();
  // Sanitised, not trusted: `next` is attacker-supplied in any link to /login.
  const next = safeNextPath(params.get('next'));

  return React.useCallback(
    (tokens: Tokens) => {
      startSession(tokens).then(
        () => router.replace(next),
        (err: unknown) => onError(describeError(err, 'Could not sign in. Please try again.')),
      );
    },
    [router, next, onError],
  );
}

/**
 * A visitor who opens /login while the session cookie still holds a live
 * session (a bookmark, a second tab) goes straight in instead of signing in
 * again. Nothing is shown while it checks; the button stays usable.
 */
function useResumeSession() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get('next'));
  React.useEffect(() => {
    let cancelled = false;
    void restoreSession().then((ok) => {
      if (ok && !cancelled) router.replace(next);
    });
    return () => {
      cancelled = true;
    };
  }, [router, next]);
}

/* ── the card ────────────────────────────────────────────────────────────── */

function AuthCard() {
  /** A session that could not be started after the server said yes (see useFinishAuth). */
  const [sessionError, setSessionError] = React.useState<string | null>(null);
  // Called HERE, not in the button, and not only for tidiness: `useSearchParams`
  // is what marks this subtree dynamic, and the prerendered shell stops at the
  // component that calls it. With the call further down, the static HTML
  // shipped the card and the heading with an empty hole where the way in
  // belongs — a visitor saw an empty card for one paint. Verified by reading
  // the served HTML.
  const finish = useFinishAuth(setSessionError);
  useResumeSession();

  return (
    <div className="w-full max-w-[420px] overflow-hidden rounded-[20px] border border-border bg-surface px-8 py-8 shadow-elev-3">
      <div className="mb-6 flex justify-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-fg shadow-elev-2">
          <UtensilsCrossed className="size-6" />
        </span>
      </div>

      {/* One heading on this card. The reference has a card <h1> AND a form
          <h3> saying something different, which reads as two pages stacked. */}
      <h1 className="mb-1 text-center text-[28px] font-[800] leading-tight tracking-[-1px] text-fg">
        {COPY.heading}
      </h1>
      <p className="mb-6 text-center text-[14px] text-fg-muted">{COPY.sub}</p>

      <GoogleButton finish={finish} />
      <PasskeyButton finish={finish} />

      {sessionError ? (
        <div className="mt-4">
          <AuthAlert>{sessionError}</AuthAlert>
        </div>
      ) : null}
    </div>
  );
}

/**
 * The page body for /login.
 *
 * `h-screen` + `overflow-y-auto` on the outer element, not `min-h-screen`:
 * `globals.css` gives `body` `overflow: hidden`, so a wrapper that merely grows
 * past the viewport gets clipped with no way to scroll to the button.
 */
export function AuthScreen() {
  return (
    <div className="scroll-thin h-screen overflow-y-auto bg-bg">
      <div className="flex min-h-full items-center justify-center px-4 py-10">
        {/* `useSearchParams` (for ?next=) makes this subtree client-rendered;
            the boundary keeps the rest of the route prerenderable. */}
        <React.Suspense fallback={null}>
          <AuthCard />
        </React.Suspense>
      </div>
    </div>
  );
}

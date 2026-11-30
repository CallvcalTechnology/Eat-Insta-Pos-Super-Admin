// From pos-business ee9e134 (src/components/auth/auth-screen.tsx), changed for the admin; keep the rest in step.
'use client';

/**
 * The admin's sign-in screen (EATINSTA_O1 plan, W1): pos-business's one auth
 * card in sign-in mode only. There is no `/signup` route, no swap row and no
 * name step: a platform admin is granted on the server
 * (`npm run platform-admin -- grant`), never made here. "Continue with Google"
 * stays; a Google account that is new or not an admin signs in and lands on
 * the not-an-admin state (RequirePlatformAdmin). pos-backend still creates an
 * account for a new Google user, server-side, as it does for pos-business.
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
 *
 * Mobile is the default method on both routes: a one-time code signs an
 * existing number in and creates an account for a new one, so it is the single
 * shortest path for either intent.
 */

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, Mail, Smartphone, UtensilsCrossed } from 'lucide-react';
import { ApiError, safeNextPath, startSession } from '@/lib/api/client';
import type { Tokens } from '@/lib/api/types';
import { cn } from '@/lib/utils';
import { EmailPanel } from './email-panel';
import { GOOGLE_CLIENT_ID, GoogleButton } from './google-button';
import { MobileOtpPanel } from './mobile-otp-panel';

/** Kept as pos-business's type because its copied panels take it; the admin only ever passes 'signin'. */
export type AuthMode = 'signin' | 'signup';
export type AuthMethod = 'mobile' | 'email';

const COPY = {
  heading: 'Eatinsta admin',
  sub: 'Sign in to manage keys and installs',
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

/** The 46px primary button, glow and all — identical on every step. */
export function PrimaryButton({
  busy,
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  return (
    <button
      {...props}
      className={cn(
        'mt-1 flex h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-primary text-[14px] font-[700] text-primary-fg',
        'shadow-[0_3px_16px_rgb(var(--btn-glow)/0.30)] transition-all duration-200',
        'hover:scale-[1.01] hover:bg-primary-hover hover:shadow-[0_5px_24px_rgb(var(--btn-glow)/0.45)]',
        'disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100 disabled:hover:shadow-[0_3px_16px_rgb(var(--btn-glow)/0.30)]',
        className,
      )}
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : null}
      {children}
    </button>
  );
}

/** A quiet line under a field — the password floor, the SMS note, the dev code. */
export function AuthHint({ id, children, mono }: { id?: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <p id={id} className={cn('px-1 text-[12px] text-fg-subtle', mono && 'font-mono')}>
      {children}
    </p>
  );
}

export interface ApiErrorParts {
  /** Field name → the server's own sentence for it. */
  fields: Record<string, string>;
  /** The sentence to show above the button, or null when a field claimed it. */
  message: string | null;
}

/**
 * Split an error into "what to put on which field" and "what to say out loud".
 *
 * The server's own words win wherever it sent any: `/otp/verify` already counts
 * the remaining tries into its message ("that code is not right — 2 tries
 * left") and `/otp/start`'s rate limit already says to wait. Replacing those
 * with house copy throws the only useful part away.
 */
export function apiErrorParts(err: unknown, fallback: string): ApiErrorParts {
  if (!(err instanceof ApiError)) return { fields: {}, message: fallback };
  const fields = err.fieldErrors();
  // A 400 or 409 that blames exactly one field puts its message in
  // `details.field` + `message`, not in the `details.fields` map.
  const named = err.conflictField;
  if (named && !fields[named] && err.serverMessage) fields[named] = err.serverMessage;
  return {
    fields,
    message: Object.keys(fields).length > 0 ? null : (err.serverMessage ?? fallback),
  };
}

/**
 * Where a visitor lands once they have a session: the gated page they were
 * bounced off (`?next=`, sanitised), else /installs. The admin has no
 * onboarding, so `kind` changes nothing: a new account goes where any sign-in
 * goes, and the platform-admin gate decides what it sees.
 *
 * The session is stored first (`startSession`, which may pick a business with
 * one refresh). If that fails, `onError` gets the sentence to show and the
 * visitor stays here.
 */
export type FinishAuth = (tokens: Tokens, kind: AuthMode) => void;

export function useFinishAuth(onError: (message: string) => void): FinishAuth {
  const router = useRouter();
  const params = useSearchParams();
  // Sanitised, not trusted: `next` is attacker-supplied in any link to /login.
  const next = safeNextPath(params.get('next'));

  return React.useCallback(
    (tokens: Tokens) => {
      const fallback = 'Could not sign in. Please try again.';
      startSession(tokens).then(
        () => router.replace(next),
        (err: unknown) =>
          // A refusal (no business, or not this business) says why in its own words.
          onError(
            err instanceof ApiError && err.code === 'FORBIDDEN'
              ? err.message
              : (apiErrorParts(err, fallback).message ?? fallback),
          ),
      );
    },
    [router, next, onError],
  );
}

/* ── the method tabs ─────────────────────────────────────────────────────── */

const METHODS: ReadonlyArray<{ value: AuthMethod; label: string; Icon: typeof Mail }> = [
  { value: 'mobile', label: 'Mobile', Icon: Smartphone },
  { value: 'email', label: 'Email', Icon: Mail },
];

export const methodTabId = (m: AuthMethod) => `auth-tab-${m}`;
export const methodPanelId = (m: AuthMethod) => `auth-panel-${m}`;

/**
 * Real tab semantics, not styled divs: each button is a `tab` owning the panel
 * below it, only the selected one is in the tab order, and the arrows move
 * between them — which is what a screen-reader user is told to expect the
 * moment the group announces itself as a tablist.
 */
function MethodTabs({ value, onChange }: { value: AuthMethod; onChange: (m: AuthMethod) => void }) {
  return (
    <div
      role="tablist"
      aria-label="Sign-in method"
      className="mb-4 flex gap-1 rounded-xl border border-border bg-surface-muted p-1"
    >
      {METHODS.map(({ value: method, label, Icon }) => {
        const active = method === value;
        return (
          <button
            key={method}
            type="button"
            role="tab"
            id={methodTabId(method)}
            aria-selected={active}
            aria-controls={methodPanelId(method)}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(method)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
              e.preventDefault();
              // Two options, so either arrow lands on the other one. Focus has
              // to follow the selection or the roving tabindex traps it here.
              const sibling =
                (e.currentTarget.nextElementSibling as HTMLElement | null) ??
                (e.currentTarget.previousElementSibling as HTMLElement | null);
              onChange(method === 'mobile' ? 'email' : 'mobile');
              sibling?.focus();
            }}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-[10px] py-2.5 text-[13px] font-[600] transition-all duration-200',
              active ? 'bg-surface text-fg shadow-elev-1' : 'text-fg-muted hover:text-fg',
            )}
          >
            <Icon className="size-3.5" aria-hidden />
            {label}
          </button>
        );
      })}
    </div>
  );
}

/* ── the card ────────────────────────────────────────────────────────────── */

function AuthCard() {
  const mode: AuthMode = 'signin';
  const copy = COPY;
  const [method, setMethod] = React.useState<AuthMethod>('mobile');
  /** A session that could not be started after the server said yes (see useFinishAuth). */
  const [sessionError, setSessionError] = React.useState<string | null>(null);
  /**
   * Autofocus the first field on arrival, and never again.
   *
   * A panel that autofocuses on every mount breaks arrow-key navigation of the
   * tabs: the arrow handler moves focus to the sibling tab, the new panel then
   * mounts, and its `autoFocus` immediately takes the focus away — so a second
   * arrow press only moved a text caret and the tablist could not be traversed.
   * Focusing the field is worth it on first paint, when nothing else has a
   * claim on the focus; after that the visitor's own focus wins.
   */
  const [arrived, setArrived] = React.useState(true);
  const pickMethod = (next: AuthMethod) => {
    setArrived(false);
    setSessionError(null);
    setMethod(next);
  };
  // Called HERE, not in each panel, and not only for tidiness: `useSearchParams`
  // is what marks this subtree dynamic, and the prerendered shell stops at the
  // component that calls it. With the call down in the panels, the static HTML
  // shipped the card, the heading and the tabs with an empty hole where the
  // form belongs — a visitor saw a form-less card for one paint. Calling it on
  // the card makes the whole card the dynamic part, so the shell renders
  // nothing and the card arrives complete. Verified by reading the served HTML.
  const finish = useFinishAuth(setSessionError);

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
        {copy.heading}
      </h1>
      <p className="mb-6 text-center text-[14px] text-fg-muted">{copy.sub}</p>

      <MethodTabs value={method} onChange={pickMethod} />

      <div
        role="tabpanel"
        id={methodPanelId(method)}
        aria-labelledby={methodTabId(method)}
        // Keyed so switching method starts the other form clean rather than
        // leaving a half-typed password behind a tab nobody is looking at.
        key={method}
      >
        {method === 'mobile' ? (
          <MobileOtpPanel finish={finish} autoFocusField={arrived} />
        ) : (
          <EmailPanel mode={mode} finish={finish} autoFocusField={arrived} />
        )}
      </div>

      {sessionError ? (
        <div className="mt-4">
          <AuthAlert>{sessionError}</AuthAlert>
        </div>
      ) : null}

      {/* Only when a client id is configured. A Google button with nothing
          behind it is the reference app's Apple and Passkey buttons: they look
          live, do nothing at all, and read as a broken app. */}
      {GOOGLE_CLIENT_ID ? (
        <>
          <div className="my-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-[11px] font-[500] text-fg-subtle">or continue with</span>
            <span className="h-px flex-1 bg-border" />
          </div>
          <GoogleButton mode={mode} finish={finish} />
        </>
      ) : null}
    </div>
  );
}

/**
 * The page body for /login.
 *
 * `h-screen` + `overflow-y-auto` on the outer element, not `min-h-screen`:
 * `globals.css` gives `body` `overflow: hidden`, so a wrapper that merely grows
 * past the viewport gets clipped with no way to scroll to the button. The
 * sign-up card with four fields is tall enough for that to matter on a short
 * laptop screen.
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

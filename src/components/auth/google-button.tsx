// From pos-business ee9e134; keep in step.
'use client';

/**
 * "Continue with Google", via Google Identity Services.
 *
 * It renders ONLY when `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is set — the caller
 * checks `GOOGLE_CLIENT_ID` so the "or continue with" divider disappears with
 * it. A sign-in button with nothing behind it is the reference app's Apple and
 * Passkey buttons: they look live, have no handler at all, and read as a
 * broken app.
 *
 * The exchange itself is `authApi.googleSignIn`, which currently rejects
 * because the backend endpoint is still being built. That rejection lands in
 * this component's error row and the button goes back to being pressable —
 * deliberately NOT a success toast, which is the reference app's worst auth
 * bug: a first-time Google user is told they are signed in, shown an overlay,
 * and then bounced back to /login, because no account was ever created.
 */

import * as React from 'react';
import { authApi } from '@/lib/api/endpoints';
import { describeError } from '@/lib/describe-error';
import { AuthAlert, type AuthMode, type FinishAuth } from './auth-screen';

/** Inlined at build time by Next, so an unset variable is an empty string. */
export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '';

const GIS_SRC = 'https://accounts.google.com/gsi/client';

/** What the button says when the exchange failed and nothing better is known. */
export const GOOGLE_SIGN_IN_FAILED = 'Google sign-in failed. Please try again.';

interface GisIdApi {
  initialize(config: { client_id: string; callback: (r: { credential?: string }) => void }): void;
  renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GisIdApi } };
  }
}

/** Loaded once per document, however many buttons mount. */
let gisLoad: Promise<void> | null = null;

function loadGis(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gisLoad) return gisLoad;
  gisLoad = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SRC}"]`);
    const script = existing ?? document.createElement('script');
    script.addEventListener('load', () => resolve());
    script.addEventListener('error', () => reject(new Error('GIS failed to load')));
    if (!existing) {
      script.src = GIS_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  }).catch((e: unknown) => {
    // Let a later mount retry rather than caching the failure forever.
    gisLoad = null;
    throw e;
  });
  return gisLoad;
}

type Phase = 'loading' | 'ready' | 'unavailable';

export function GoogleButton({ mode, finish }: { mode: AuthMode; finish: FinishAuth }) {
  const container = React.useRef<HTMLDivElement | null>(null);
  // 'loading' from the initial value, not from an effect: setting it as the
  // effect runs is exactly what `react-hooks/set-state-in-effect` forbids.
  const [phase, setPhase] = React.useState<Phase>('loading');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  /** The credential handler, kept current without re-initialising GIS. */
  const exchange = React.useCallback(
    async (credential: string) => {
      setBusy(true);
      setError(null);
      try {
        const result = await authApi.googleSignIn(credential);
        // A first-time Google user is a sign-UP whichever route they are on,
        // so they go to /onboarding rather than to an empty /menu — the same
        // rule the code and email paths follow.
        finish(result, result.isNewUser ? 'signup' : mode);
      } catch (err) {
        // Our own words for anything but a 4xx: a non-production pos-backend
        // sends the exception's own text for a 5xx (the websites' security
        // review, finding 8).
        setError(describeError(err, GOOGLE_SIGN_IN_FAILED));
      } finally {
        setBusy(false);
      }
    },
    [finish, mode],
  );

  const exchangeRef = React.useRef(exchange);
  React.useEffect(() => {
    exchangeRef.current = exchange;
  }, [exchange]);

  React.useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let cancelled = false;

    loadGis()
      .then(() => {
        const parent = container.current;
        const id = window.google?.accounts?.id;
        if (cancelled || !parent || !id) return;
        id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (r) => {
            if (r.credential) void exchangeRef.current(r.credential);
            else setError('Google sign-in was cancelled.');
          },
        });
        parent.replaceChildren();
        id.renderButton(parent, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: mode === 'signup' ? 'signup_with' : 'continue_with',
          shape: 'rectangular',
          logo_alignment: 'center',
          // GIS needs a pixel width; the card's content box is 356px wide.
          width: Math.min(400, Math.round(parent.offsetWidth) || 356),
        });
        setPhase('ready');
      })
      .catch(() => {
        if (cancelled) return;
        setPhase('unavailable');
        setError('Could not load Google sign-in. Use a mobile number or an email address instead.');
      });

    return () => {
      cancelled = true;
    };
  }, [mode]);

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={container}
        // Google's own button lives in here. Reserved height so the card does
        // not jump by 44px when it arrives.
        className="flex min-h-[44px] w-full items-center justify-center"
        aria-busy={phase === 'loading' || busy}
      />
      {phase === 'loading' ? (
        <p className="text-center text-[12px] text-fg-subtle">Loading Google sign-in…</p>
      ) : null}
      {busy ? <p className="text-center text-[12px] text-fg-subtle">Signing you in with Google…</p> : null}
      <AuthAlert>{error}</AuthAlert>
    </div>
  );
}

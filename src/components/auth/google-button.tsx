// From pos-business ee9e134, changed for the admin; keep the rest in step.
'use client';

/**
 * "Continue with Google", via Google Identity Services — the only way into the
 * admin (EATINSTA_O2_GOOGLE_ONLY_PLAN, G3; O2-R1).
 *
 * The exchange is `authApi.google`, which always sends `signInOnly: true`
 * (O2-R7): the server never creates an account here, so a Google account
 * nobody has added answers 404 NO_ACCOUNT and this button says so. An account
 * that exists but is not a platform admin signs in and lands on the
 * not-an-admin state (RequirePlatformAdmin) — the gate, not this button, is
 * what decides that.
 *
 * With no `NEXT_PUBLIC_GOOGLE_CLIENT_ID` it renders the line saying so instead
 * of a button: Google is the only way in, so an unset client id is an admin
 * nobody can sign in to, and saying that — with the setting's own name, because
 * whoever reads this card is the one who sets it — beats a button that looks
 * live and does nothing, which is the reference app's Apple and Passkey
 * buttons.
 *
 * A rejected exchange lands in this component's error row and the button goes
 * back to being pressable — deliberately NOT a success toast, which is the
 * reference app's worst auth bug: a first-time Google user is told they are
 * signed in, shown an overlay, and then bounced back to /login, because no
 * account was ever created.
 */

import * as React from 'react';
import { ApiError } from '@/lib/api/client';
import { authApi } from '@/lib/api/endpoints';
import { Notice } from '@/components/analytics/notice';
import { describeError } from '@/lib/describe-error';
import { AuthAlert, type FinishAuth } from './auth-screen';

/** What a Google account with no Eatinsta account is told (O2-R7). An admin is
 *  added by another admin, so that — not the Eatinsta app — is the way on. */
export const NO_ACCOUNT_FOR_GOOGLE = 'No Eatinsta account for this Google account. Ask an Eatinsta admin to add you.';

/** Inlined at build time by Next, so an unset variable is an empty string. */
export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '';

/** What the card says when no Google client is configured for this admin. */
export const NO_GOOGLE_CLIENT =
  'Google sign-in is not set up on this admin yet, so there is no way to sign in. Set NEXT_PUBLIC_GOOGLE_CLIENT_ID and rebuild.';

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

export function GoogleButton({ finish }: { finish: FinishAuth }) {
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
        const result = await authApi.google(credential);
        // signInOnly: the server never makes an account here, so this is
        // always an existing account signing in.
        finish(result);
      } catch (err) {
        // Our own words for anything but a 4xx: a non-production pos-backend
        // sends the exception's own text for a 5xx (the websites' security
        // review, finding 8).
        if (err instanceof ApiError && err.code === 'NO_ACCOUNT') setError(NO_ACCOUNT_FOR_GOOGLE);
        else setError(describeError(err, GOOGLE_SIGN_IN_FAILED));
      } finally {
        setBusy(false);
      }
    },
    [finish],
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
          text: 'continue_with',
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
        // There is nothing else to offer, so this says what to do instead.
        setError('Could not load Google sign-in. Check the connection and reload the page.');
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!GOOGLE_CLIENT_ID) return <Notice>{NO_GOOGLE_CLIENT}</Notice>;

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

// From pos-business ee9e134; keep in step.
'use client';

/**
 * The signed-in gate.
 *
 * Extracted from `app/(app)/layout.tsx` so onboarding can use the same one.
 * Onboarding is post-signup setup, and before this gate existed a signed-out
 * visitor could fill in all fifteen fields, submit, and have the 401 handler
 * hard-navigate to /login — throwing away everything typed, with the error
 * message never visible because the page was already unloading. The reference
 * has the same gate on its onboarding layout for the same reason.
 *
 * Both route groups use this one gate: `app/(app)/layout.tsx` and
 * `app/(onboarding)/layout.tsx`. Keep it that way — two copies of a redirect
 * rule is two chances to disagree about when a visitor is signed in.
 */

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { restoreSession, tokenPresence } from '@/lib/api/client';
import { LoadingState } from '@/components/ui/states';

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  // The access token lives in sessionStorage, which does not exist on the server.
  // Reading it through useSyncExternalStore keeps the server render and the
  // hydrating client render in agreement (both `false`), then swaps in the
  // real value — no hydration mismatch, and no state written from an effect.
  const hasToken = React.useSyncExternalStore(
    tokenPresence.subscribe,
    tokenPresence.get,
    tokenPresence.getServer,
  );

  React.useEffect(() => {
    // Read the store directly rather than trusting `hasToken`, which is still
    // the server snapshot (`false`) on the very first commit after hydration.
    if (tokenPresence.get()) return;
    // A new tab or a reopened browser has no access token yet, but the
    // HttpOnly session cookie may still hold a live session: ask for one
    // before sending anyone to sign in. Success saves the token, which
    // re-renders this gate through the store.
    let cancelled = false;
    void restoreSession().then((ok) => {
      if (ok || cancelled) return;
      const next = window.location.pathname + window.location.search;
      router.replace(`/login?next=${encodeURIComponent(next)}`);
    });
    return () => {
      cancelled = true;
    };
  }, [hasToken, router]);

  if (!hasToken) return <LoadingState label="Checking your session…" />;

  return <>{children}</>;
}

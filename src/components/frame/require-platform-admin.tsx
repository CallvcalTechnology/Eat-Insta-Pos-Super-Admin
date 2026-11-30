'use client';

/**
 * The platform-admin gate, inside RequireAuth.
 *
 * Being signed in is not enough: pos-backend's account system serves every
 * restaurant owner too. Only an account in `PlatformAdmin` (checked by the
 * server on every request, never put in a token) passes. The gate asks
 * `GET /v1/platform/me` and renders its children only on a 200:
 *
 * - 403: "This account is not an Eatinsta admin", with Sign out;
 * - any other failure: the error with Try again; the page is never shown;
 * - while asking: the same loading frame RequireAuth shows before it.
 *
 * The server still refuses every /v1/platform call from a non-admin; this gate
 * only decides what the browser shows.
 */

import * as React from 'react';
import { ApiError } from '@/lib/api/client';
import { describeError } from '@/lib/describe-error';
import { useMeQuery, useSignOut } from '@/lib/session';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingState } from '@/components/ui/states';

export const NOT_AN_ADMIN = 'This account is not an Eatinsta admin';

/**
 * ErrorState with "Sign out" where its "Try again" would be.
 *
 * `ui/states.tsx` is copied unchanged from pos-business and its ErrorState
 * offers only `onRetry`. So ErrorState hands its frame to this column (its own
 * size and padding set to zero) and the button follows it with the same 12px
 * gap ErrorState puts before its own button; the outer frame has ErrorState's
 * size, so the state lands exactly where every other state does.
 */
function NotAnAdmin({ onSignOut, busy }: { onSignOut: () => void; busy: boolean }) {
  return (
    <div className="flex min-h-60 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <ErrorState
        title={NOT_AN_ADMIN}
        description="Sign in with an Eatinsta admin account, or ask an Eatinsta admin to add this one."
        className="min-h-0 p-0"
      />
      <Button size="sm" onClick={onSignOut} loading={busy}>
        Sign out
      </Button>
    </div>
  );
}

export function RequirePlatformAdmin({ children }: { children: React.ReactNode }) {
  const me = useMeQuery();
  const signOut = useSignOut();
  const [leaving, setLeaving] = React.useState(false);

  if (me.isPending) return <LoadingState label="Checking your admin access…" />;

  if (me.isError) {
    if (me.error instanceof ApiError && me.error.status === 403) {
      return (
        <NotAnAdmin
          busy={leaving}
          onSignOut={() => {
            setLeaving(true);
            void signOut();
          }}
        />
      );
    }
    return <ErrorState description={describeError(me.error)} onRetry={() => void me.refetch()} />;
  }

  return <>{children}</>;
}

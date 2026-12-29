'use client';

/**
 * "Sign in with a passkey" (pos-backend D93), under the Google button. Only the few admins the server
 * allows can have one, added in Admin Settings → Security; the server refuses any other. Not shown in a
 * browser without passkeys.
 */

import * as React from 'react';
import { startAuthentication } from '@simplewebauthn/browser';
import { KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { authApi } from '@/lib/api/endpoints';
import { describePasskeyError, usePasskeySupport } from '@/lib/passkey';
import { AuthAlert, type FinishAuth } from './auth-screen';

export function PasskeyButton({ finish }: { finish: FinishAuth }) {
  const supported = usePasskeySupport();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  if (!supported) return null;

  const signIn = async () => {
    setBusy(true);
    setError(null);
    try {
      const { challengeId, options } = await authApi.passkeyOptions();
      const response = await startAuthentication({ optionsJSON: options });
      finish(await authApi.passkey({ challengeId, response }));
    } catch (e) {
      setError(describePasskeyError(e, 'Passkey sign-in failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 flex flex-col gap-2">
      <Button type="button" size="lg" className="w-full" loading={busy} onClick={() => void signIn()}>
        <KeyRound /> Sign in with a passkey
      </Button>
      <AuthAlert>{error}</AuthAlert>
    </div>
  );
}

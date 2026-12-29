'use client';

// Passkeys (pos-backend D93): the browser's part. The server says who may have one and checks every answer.

import * as React from 'react';
import { browserSupportsWebAuthn, WebAuthnError } from '@simplewebauthn/browser';
import { describeError } from '@/lib/describe-error';

const never = () => () => {};

/** Whether this browser has passkeys; false while the page is prerendered. */
export const usePasskeySupport = (): boolean => React.useSyncExternalStore(never, browserSupportsWebAuthn, () => false);

/** The sentence for a passkey prompt that failed, or for the server's refusal. */
export function describePasskeyError(e: unknown, fallback: string): string {
  if (e instanceof WebAuthnError && e.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED') return 'This device already has a passkey for this account.';
  // The browser gives one error for "cancelled", "timed out" and "no passkey here", on purpose.
  if (e instanceof Error && (e.name === 'NotAllowedError' || e.name === 'AbortError')) return 'The passkey was not used: it was cancelled or took too long.';
  return describeError(e, fallback);
}

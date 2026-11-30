// From pos-business ee9e134; keep in step.
'use client';

/**
 * Email and password — the one place the two routes genuinely differ, because
 * an email address alone proves nothing: signing in needs a password to check,
 * signing up needs a name and a password to store.
 *
 * `/login` posts `/v1/auth/login`, `/signup` posts `/v1/auth/signup`. Both land
 * a live session; a sign-up goes on to `/onboarding` because the account it
 * just created has a Tenant and no Brand yet.
 */

import * as React from 'react';
import { ApiError } from '@/lib/api/client';
import { authApi } from '@/lib/api/endpoints';
import { MIN_PASSWORD_LENGTH } from '@/lib/api/types';
import { FloatingField, FloatingRow } from '@/components/ui/floating-field';
import { AuthAlert, AuthHint, PrimaryButton, apiErrorParts, type AuthMode, type FinishAuth } from './auth-screen';

export function EmailPanel({ mode, finish, autoFocusField = true }: { mode: AuthMode; finish: FinishAuth; autoFocusField?: boolean }) {
  const signingUp = mode === 'signup';

  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [businessName, setBusinessName] = React.useState('');

  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [fields, setFields] = React.useState<Record<string, string>>({});

  /** The hint and the error share one slot, so only one of them is ever present. */
  const showPasswordHint = signingUp && !fields.password;

  const clearErrors = () => {
    setMessage(null);
    setFields({});
  };

  async function submit() {
    if (signingUp && password.length < MIN_PASSWORD_LENGTH) {
      // Said before the request rather than after it: the server enforces the
      // same floor, but a round trip to be told the obvious is a round trip.
      setFields({ password: `Use at least ${MIN_PASSWORD_LENGTH} characters.` });
      return;
    }

    setBusy(true);
    clearErrors();
    try {
      if (signingUp) {
        const business = businessName.trim();
        const tokens = await authApi.signup({
          name: name.trim(),
          email: email.trim(),
          password,
          ...(business ? { businessName: business } : {}),
        });
        finish(tokens, 'signup');
      } else {
        const tokens = await authApi.login({ login: email.trim(), password });
        finish(tokens, 'signin');
      }
    } catch (err) {
      const parts = apiErrorParts(err, signingUp ? 'Could not create your account. Please try again.' : 'Could not sign in. Please try again.');
      setFields(parts.fields);
      // A rejected password must not name which half was wrong, so this one
      // sentence stands in for the server's — the only place house copy beats
      // the server's own words.
      const credentials =
        err instanceof ApiError && (err.code === 'INVALID_CREDENTIALS' || err.code === 'UNAUTHENTICATED');
      setMessage(credentials ? 'That email or password is not right.' : parts.message);
    } finally {
      setBusy(false);
    }
  }

  const ready = signingUp
    ? Boolean(name.trim() && email.trim() && password)
    : Boolean(email.trim() && password);

  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {signingUp ? (
        <FloatingRow fieldId="email-name" error={fields.name}>
          <FloatingField
            id="email-name"
            name="name"
            label="Full name"
            autoComplete="name"
            autoFocus={autoFocusField}
            value={name}
            invalid={Boolean(fields.name)}
            onChange={(e) => {
              setName(e.target.value);
              clearErrors();
            }}
          />
        </FloatingRow>
      ) : null}

      <FloatingRow fieldId="email-address" error={fields.email}>
        <FloatingField
          id="email-address"
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          autoFocus={autoFocusField && !signingUp}
          value={email}
          invalid={Boolean(fields.email) || Boolean(message)}
          onChange={(e) => {
            setEmail(e.target.value);
            clearErrors();
          }}
        />
      </FloatingRow>

      <div className="min-w-0">
        <FloatingRow fieldId="email-password" error={fields.password}>
          <FloatingField
            id="email-password"
            name="password"
            label="Password"
            type="password"
            autoComplete={signingUp ? 'new-password' : 'current-password'}
            // Tied to whether the hint is ACTUALLY rendered, not just to the
            // mode. The hint is replaced by the error message as soon as there
            // is one, so pointing at it unconditionally left a dangling
            // `aria-describedby` — a screen reader announcing a description
            // that is no longer in the document.
            aria-describedby={showPasswordHint ? 'email-password-hint' : undefined}
            value={password}
            invalid={Boolean(fields.password) || Boolean(message)}
            onChange={(e) => {
              setPassword(e.target.value);
              clearErrors();
            }}
          />
        </FloatingRow>
        {showPasswordHint ? (
          <AuthHint id="email-password-hint">At least {MIN_PASSWORD_LENGTH} characters.</AuthHint>
        ) : null}
      </div>

      {signingUp ? (
        <FloatingRow fieldId="email-business" error={fields.businessName}>
          <FloatingField
            id="email-business"
            name="businessName"
            label="Business name (optional)"
            autoComplete="organization"
            value={businessName}
            invalid={Boolean(fields.businessName)}
            onChange={(e) => {
              setBusinessName(e.target.value);
              clearErrors();
            }}
          />
        </FloatingRow>
      ) : null}

      <AuthAlert>{message}</AuthAlert>

      <PrimaryButton type="submit" busy={busy} disabled={busy || !ready}>
        {signingUp ? (busy ? 'Creating your account…' : 'Create account') : busy ? 'Signing in…' : 'Sign in'}
      </PrimaryButton>
    </form>
  );
}

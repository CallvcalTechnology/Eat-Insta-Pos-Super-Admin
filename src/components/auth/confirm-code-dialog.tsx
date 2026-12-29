'use client';

/**
 * The emailed code for a protected change (pos-backend D76, Sonu 2026-12-22: "there should be
 * email OTP for changing any secrets").
 *
 * The API client hands every 403 CONFIRM_CODE_REQUIRED here (setConfirmHandler). The dialog asks the
 * server to email the admin a code, takes it, and sends the same request again with it. A wrong
 * code keeps the dialog open; any other answer (saved, or a field the server refused) closes it
 * and goes back to the screen that saved, as if nothing had stood in between.
 *
 * An admin with a passkey (D93) is asked for that instead, and no email goes out unless they ask.
 *
 * When the server cannot send email, a code printed on the server works too:
 * `npm run server-settings -- confirm-code <admin email>`.
 */

import * as React from 'react';
import { startAuthentication } from '@simplewebauthn/browser';
import { KeyRound, Loader2, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ApiError, type ConfirmProof, setConfirmHandler } from '@/lib/api/client';
import { platformApi } from '@/lib/api/endpoints';
import { describeError } from '@/lib/describe-error';
import { describePasskeyError, usePasskeySupport } from '@/lib/passkey';

interface Pending {
  retry: (proof: ConfirmProof) => Promise<unknown>;
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
}

export const NOT_CONFIRMED = 'Not saved: the change was not confirmed.';

/** Mounted once in the console's shell. */
export function ConfirmCodeHost() {
  const [pending, setPending] = React.useState<Pending | null>(null);
  const active = React.useRef(false);

  React.useEffect(() => {
    setConfirmHandler(
      (retry) =>
        new Promise((resolve, reject) => {
          // One change at a time: a second protected save while the dialog is open waits for none.
          if (active.current) {
            reject(new ApiError('CONFIRM_CODE_REQUIRED', 'Finish the change that is waiting for its code first.', 403, undefined, null));
            return;
          }
          active.current = true;
          setPending({ retry, resolve, reject });
        }),
    );
    return () => setConfirmHandler(null);
  }, []);

  if (!pending) return null;
  const done = () => {
    active.current = false;
    setPending(null);
  };
  return <ConfirmCodeDialog pending={pending} onDone={done} />;
}

function ConfirmCodeDialog({ pending, onDone }: { pending: Pending; onDone: () => void }) {
  const supported = usePasskeySupport();
  // 'looking': finding out whether this admin has a passkey here, before any email goes out.
  const [way, setWay] = React.useState<'looking' | 'passkey' | 'code'>('looking');
  const [code, setCode] = React.useState('');
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const [devCode, setDevCode] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [waitUntil, setWaitUntil] = React.useState(0);
  const [now, setNow] = React.useState(() => Date.now());

  const send = React.useCallback(async () => {
    setSending(true);
    setError(null);
    try {
      const answer = await platformApi.confirmCode();
      setSentTo(answer.sentTo);
      setDevCode(answer.devCode ?? null);
      setWaitUntil(Date.now() + answer.resendAfterSeconds * 1000);
    } catch (e) {
      // BUSY carries the server's own reason (no email set up, or the send failed).
      const retryAfter = e instanceof ApiError ? Number(e.details?.retryAfterSeconds ?? 0) : 0;
      if (retryAfter > 0 && retryAfter <= 60) setWaitUntil(Date.now() + retryAfter * 1000);
      setError(e instanceof ApiError && e.code === 'BUSY' && e.serverMessage ? e.serverMessage : describeError(e, 'Could not send the code. Try again.'));
    } finally {
      setSending(false);
    }
  }, []);

  const emailCode = React.useCallback(() => {
    setWay('code');
    void send();
  }, [send]);

  // With no passkey here, the code goes out as the dialog opens.
  const started = React.useRef(false);
  React.useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      const has = supported && (await platformApi.passkeys.list().then((l) => l.passkeys.length > 0, () => false));
      if (has) setWay('passkey');
      else emailCode();
    })();
  }, [supported, emailCode]);

  React.useEffect(() => {
    if (waitUntil <= now) return;
    const t = window.setTimeout(() => setNow(Date.now()), 1000);
    return () => window.clearTimeout(t);
  }, [waitUntil, now]);
  const waitSeconds = Math.max(0, Math.ceil((waitUntil - now) / 1000));

  const cancel = () => {
    pending.reject(new ApiError('CONFIRM_CODE_REQUIRED', NOT_CONFIRMED, 403, undefined, null));
    onDone();
  };

  const confirm = async (proof: ConfirmProof) => {
    setChecking(true);
    setError(null);
    try {
      const out = await pending.retry(proof);
      pending.resolve(out);
      onDone();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'CONFIRM_CODE_WRONG') {
        setError(e.message);
        setCode('');
        setChecking(false);
        return;
      }
      // Anything else is the change's own answer (a field refused, say): back to the screen.
      pending.reject(e);
      onDone();
    }
  };

  const confirmWithPasskey = async () => {
    setChecking(true);
    setError(null);
    let passkey: string;
    try {
      const { challengeId, options } = await platformApi.passkeys.confirmOptions();
      const response = await startAuthentication({ optionsJSON: options });
      // Plain ASCII: every value in it is base64url or a fixed word.
      passkey = btoa(JSON.stringify({ challengeId, response })).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
    } catch (e) {
      setError(describePasskeyError(e, 'Could not use the passkey. Try again, or use an emailed code.'));
      setChecking(false);
      return;
    }
    await confirm({ passkey });
  };

  const ready = /^\d{6}$/.test(code) && !checking;

  if (way !== 'code') {
    return (
      <Dialog open onOpenChange={(o) => !o && !checking && cancel()}>
        <DialogContent size="sm" eyebrow="Protected change" title={way === 'passkey' ? 'Confirm with your passkey' : 'Confirm this change'}>
          {way === 'looking' ? (
            <p className="flex items-center gap-2 text-[13px] text-fg-muted" role="status">
              <Loader2 className="size-4 animate-spin" aria-hidden /> One moment…
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex gap-3 rounded-[14px] bg-primary-soft px-4 py-3 text-[12.5px] leading-relaxed text-primary">
                <KeyRound className="mt-0.5 size-4 shrink-0" aria-hidden />
                <p>
                  Secrets, sign-in and payment settings, email sending and admin access need a confirmation. Use your fingerprint, face or device PIN.
                </p>
              </div>
              {error ? (
                <p role="alert" className="text-[12.5px] text-danger">
                  {error}
                </p>
              ) : null}
              <div className="flex items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="px-0"
                  disabled={checking}
                  onClick={() => {
                    setError(null);
                    emailCode();
                  }}
                >
                  Email me a code instead
                </Button>
                <div className="flex gap-2">
                  <Button type="button" onClick={cancel} disabled={checking}>
                    Cancel
                  </Button>
                  <Button type="button" variant="primary" autoFocus loading={checking} onClick={() => void confirmWithPasskey()}>
                    Use passkey
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !checking && cancel()}>
      <DialogContent size="sm" eyebrow="Protected change" title="Enter the code we emailed you">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (ready) void confirm({ code });
          }}
        >
          <div className="flex gap-3 rounded-[14px] bg-primary-soft px-4 py-3 text-[12.5px] leading-relaxed text-primary">
            <MailCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              Secrets, sign-in and payment settings, email sending and admin access need a code from your email.{' '}
              {sending && !sentTo ? 'Sending it now…' : sentTo ? `We sent a 6-digit code to ${sentTo}. It works once, for 10 minutes.` : null}
            </p>
          </div>
          {devCode ? (
            <p className="rounded-[10px] bg-surface-muted px-3 py-2 text-[12.5px] text-fg-muted">
              Development server without email: the code is <span className="font-mono font-semibold text-fg">{devCode}</span>.
            </p>
          ) : null}
          <Field label="Code" htmlFor="confirm-code" error={error ?? undefined}>
            <Input
              id="confirm-code"
              autoFocus
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="123456"
              className="font-mono tracking-[0.3em]"
              aria-invalid={error ? true : undefined}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </Field>
          <div className="flex items-center justify-between gap-2">
            <Button type="button" variant="link" size="sm" className="px-0" disabled={sending || waitSeconds > 0} onClick={() => void send()}>
              {waitSeconds > 0 ? `Send a new code in ${waitSeconds}s` : 'Send a new code'}
            </Button>
            <div className="flex gap-2">
              <Button type="button" onClick={cancel} disabled={checking}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={!ready} loading={checking}>
                Confirm and save
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

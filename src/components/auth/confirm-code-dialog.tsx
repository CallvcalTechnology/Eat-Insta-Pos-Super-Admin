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
 * When the server cannot send email, a code printed on the server works too:
 * `npm run server-settings -- confirm-code <admin email>`.
 */

import * as React from 'react';
import { MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ApiError, setConfirmHandler } from '@/lib/api/client';
import { platformApi } from '@/lib/api/endpoints';
import { describeError } from '@/lib/describe-error';

interface Pending {
  retry: (code: string) => Promise<unknown>;
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
}

export const NOT_CONFIRMED = 'Not saved: the change was not confirmed with the emailed code.';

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

  // The code goes out as the dialog opens.
  const started = React.useRef(false);
  React.useEffect(() => {
    if (started.current) return;
    started.current = true;
    void send();
  }, [send]);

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

  const confirm = async () => {
    setChecking(true);
    setError(null);
    try {
      const out = await pending.retry(code);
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

  const ready = /^\d{6}$/.test(code) && !checking;

  return (
    <Dialog open onOpenChange={(o) => !o && !checking && cancel()}>
      <DialogContent size="sm" eyebrow="Protected change" title="Enter the code we emailed you">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (ready) void confirm();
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

// From pos-business ee9e134 (src/components/auth/mobile-otp-panel.tsx), changed for the admin; keep the rest in step.
'use client';

/**
 * Sign in with a one-time code. The admin's change (EATINSTA_O1 plan, W1): a
 * number with no account is told so ("No Eatinsta admin account for this
 * number.") and the panel goes back to the number. There is no name step, and
 * `/v1/auth/signup/phone` is never called: an admin is granted on the server,
 * never made here.
 *
 * pos-business's notes follow.
 *
 * Sign in / sign up with a one-time code — ONE flow, not two.
 *
 * `POST /v1/auth/otp/start` answers identically whether or not the number has
 * an account (otherwise the endpoint becomes a way to ask which phone numbers
 * are customers), and `verify` is what reveals which it was. So the panel is
 * the same on `/login` and `/signup`: a verified existing number gets a
 * session, a verified new number gets a name step and then an account.
 *
 * Three steps: number → code → name (new numbers only).
 */

import * as React from 'react';
import { ApiError } from '@/lib/api/client';
import { authApi } from '@/lib/api/endpoints';
import { needsSignupName, type OtpStartResult } from '@/lib/api/types';
import { FloatingField, FloatingRow } from '@/components/ui/floating-field';
import { formatMmSs, useCountdown } from '@/lib/hooks/countdown';
import { AuthAlert, AuthHint, PrimaryButton, apiErrorParts, type FinishAuth } from './auth-screen';
import { OTP_LENGTH, OtpBoxes, type OtpBoxesHandle } from './otp-boxes';
import { clearLiveChallenge, readLiveChallenge, writeLiveChallenge, type LiveChallenge } from './live-challenge';

/**
 * The ten national digits, from whatever was typed or pasted.
 *
 * There is no country picker on purpose: this is an India-first POS and the
 * server only accepts Indian numbers, so a picker offering 200 countries —
 * which is what the reference app ships — is 199 ways to be told "enter a
 * valid mobile number". `region: 'IN'` goes with the request and the server
 * still owns the canonical E.164 form.
 *
 * Both strips below are length-gated. A naive "drop a leading 91" deletes the
 * first two digits of every valid 91x-xxxxxxx mobile, which the backend's
 * `phone.ts` calls out as a bug that already shipped once in this ecosystem.
 */
export function nationalDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  // 12 digits beginning 91 is +91 followed by a ten-digit number…
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  // …and 11 beginning 0 is the trunk prefix. Indian mobiles start 6–9, so
  // neither rule can fire on a plain ten-digit number.
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits.slice(0, 10);
}

/** "+919876543210" → "+91 98765 43210", for showing a number back to its owner.
 *  Display only — the stored and sent form is always the server's E.164. */
export function prettyPhone(e164: string): string {
  return e164.replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2');
}

const PHONE_DIGITS = 10;

type Step = 'phone' | 'code';

/** What a verified number with no account is told. */
export const NO_ADMIN_FOR_NUMBER = 'No Eatinsta admin account for this number.';

interface Challenge {
  result: OtpStartResult;
  /** The number it was sent to, so "Change number" can tell it is unchanged. */
  phone: string;
}

export function MobileOtpPanel({ finish, autoFocusField = true }: { finish: FinishAuth; autoFocusField?: boolean }) {
  const { secondsLeft, start: clockStart } = useCountdown();
  const otp = React.useRef<OtpBoxesHandle>(null);
  /** Set when a wrong code needs the caret put back once the boxes are live again. */
  const refocusWhenEnabled = React.useRef(false);

  // Read once, during the first render, through a lazy initialiser — NOT in an
  // effect. `react-hooks/set-state-in-effect` forbids the effect spelling, and
  // it is right to: seeding from an effect paints the empty form first and then
  // replaces it.
  const [restored] = React.useState<LiveChallenge | null>(() =>
    typeof window === 'undefined' ? null : readLiveChallenge(),
  );

  const [step, setStep] = React.useState<Step>(restored ? 'code' : 'phone');
  const [phone, setPhone] = React.useState(restored?.phone ?? '');
  const [challenge, setChallenge] = React.useState<Challenge | null>(
    restored ? { result: restored.result, phone: restored.phone } : null,
  );
  const [code, setCode] = React.useState('');
  /**
   * Which number the cooldown belongs to.
   *
   * The server's cooldown is per NUMBER (`otp.service.ts` looks up a live
   * challenge `where: { phone }`), so a cooldown running for one number must
   * not disable sending to another. Without this the clock was panel-global:
   * send a code to a mistyped number, press "Change number", type the right
   * one, and the button sat there reading "Try again in 00:29" for a number the
   * server had never heard of.
   */
  const [cooldownPhone, setCooldownPhone] = React.useState<string | null>(null);

  /** Start the cooldown and record whose it is. Always this, never `clockStart`. */
  const startCooldown = (seconds: number, forPhone: string) => {
    setCooldownPhone(forPhone);
    clockStart(seconds);
  };

  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [fields, setFields] = React.useState<Record<string, string>>({});

  /**
   * Put the caret back in the first box once it is actually focusable again.
   *
   * This cannot be done in the `catch` that wipes the code: `busy` is still
   * true there, the boxes are rendered `disabled`, and focusing a disabled
   * input is a no-op. It cannot be done right after `setBusy(false)` either,
   * because that does not reach the DOM until React commits. So it waits for
   * the commit that re-enables them. No state is set here, so
   * `react-hooks/set-state-in-effect` is satisfied.
   */
  React.useEffect(() => {
    if (busy || !refocusWhenEnabled.current) return;
    refocusWhenEnabled.current = false;
    otp.current?.focusFirst();
  }, [busy]);

  const clearErrors = () => {
    setMessage(null);
    setFields({});
  };

  /** Is the running cooldown about the number currently in the field? */
  const cooldownHere = cooldownPhone === phone && secondsLeft > 0;
  /** A code is already live for this exact number — no point asking for another. */
  const liveForThisNumber = challenge?.phone === phone && (cooldownHere || step === 'code');

  /** Both "Send OTP" and "Resend OTP" come here, so a resend really resends.
   *  The reference app's resend button only resets its own countdown and never
   *  calls the API, so the second code never arrives. */
  async function sendCode() {
    setBusy(true);
    clearErrors();
    try {
      const result = await authApi.otpStart({ phone, region: 'IN' });
      writeLiveChallenge(result, phone);
      setChallenge({ result, phone });
      setCode('');
      setStep('code');
      startCooldown(result.resendInSeconds, phone);
    } catch (err) {
      const parts = apiErrorParts(err, 'Could not send the code just now. Please try again.');
      setFields(parts.fields);
      setMessage(parts.message);
      // RATE_LIMITED says how long is left on a code that was just sent.
      // Honour it, so the button is not enabled into a certain refusal.
      const wait = err instanceof ApiError ? err.details?.resendInSeconds : undefined;
      if (typeof wait === 'number' && wait > 0) {
        startCooldown(wait, phone);
        // That code is still the one in their inbox, so stay on (or go back
        // to) the step where they can type it instead of stranding them.
        if (challenge?.phone === phone) setStep('code');
      }
    } finally {
      setBusy(false);
    }
  }

  async function verify(entered: string) {
    if (!challenge || busy) return;
    setBusy(true);
    clearErrors();
    try {
      const result = await authApi.otpVerify({ challengeId: challenge.result.challengeId, code: entered });
      clearLiveChallenge();
      if (needsSignupName(result) || result.isNewUser) {
        // A proved number with no account. The admin makes no accounts, so
        // the signup token is dropped unused and the visitor is told plainly.
        setChallenge(null);
        setCode('');
        setStep('phone');
        setMessage(NO_ADMIN_FOR_NUMBER);
        return;
      }
      finish(result, 'signin');
    } catch (err) {
      const parts = apiErrorParts(err, 'That code did not work. Please try again.');
      // The server's message already counts the remaining tries, so it is the
      // message — there is no house copy to write here.
      setMessage(parts.message ?? Object.values(parts.fields)[0] ?? null);
      setCode('');
      // NOT `otp.current?.focusFirst()` here. The boxes render `disabled={busy}`
      // and `busy` is still true at this point, so the browser has already
      // blurred them and `.focus()` on a disabled input does nothing — the
      // caret ended up on <body> after every wrong code, and the visitor had to
      // click back into the first box. `setBusy(false)` below does not take
      // effect until React commits, so the focus has to happen after that
      // commit; the effect below does it.
      refocusWhenEnabled.current = true;
    } finally {
      setBusy(false);
    }
  }

  /* ── number ─────────────────────────────────────────────────────────────── */

  if (step === 'phone') {
    return (
      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (liveForThisNumber) {
            setStep('code');
            return;
          }
          void sendCode();
        }}
      >
        <FloatingRow fieldId="auth-phone" error={fields.phone}>
          <FloatingField
            id="auth-phone"
            name="phone"
            label="Mobile number"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            autoFocus={autoFocusField}
            prefix="+91"
            value={phone}
            invalid={Boolean(fields.phone)}
            onChange={(e) => {
              setPhone(nationalDigits(e.target.value));
              clearErrors();
            }}
          />
        </FloatingRow>

        <AuthHint>A 6-digit code arrives by SMS.</AuthHint>

        <AuthAlert>{message}</AuthAlert>

        <PrimaryButton
          type="submit"
          busy={busy}
          // `cooldownHere`, not `secondsLeft`: a cooldown is the SERVER's
          // per-number rule, so one running for a different number must not
          // disable sending to this one.
          disabled={busy || phone.length < PHONE_DIGITS || (cooldownHere && !liveForThisNumber)}
        >
          {liveForThisNumber
            ? 'Enter the code we sent'
            : cooldownHere
              ? `Try again in ${formatMmSs(secondsLeft)}`
              : busy
                ? 'Sending…'
                : 'Send OTP'}
        </PrimaryButton>
      </form>
    );
  }

  /* ── code ───────────────────────────────────────────────────────────────── */

  // step === 'code'
  const devHintId = challenge?.result.devCode ? 'auth-otp-dev' : undefined;
  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void verify(code);
      }}
    >
      <p className="text-center text-[13px] leading-[1.5] text-fg-muted">
        Enter the 6-digit code sent to{' '}
        <span className="font-[600] text-fg">{challenge?.result.phoneMasked}</span>
      </p>

      <OtpBoxes
        ref={otp}
        label="One-time code"
        value={code}
        invalid={Boolean(message)}
        disabled={busy}
        autoFocus
        describedBy={devHintId}
        onChange={(next) => {
          setCode(next);
          if (message) setMessage(null);
        }}
        onComplete={(entered) => void verify(entered)}
      />

      {/* Driven purely by the field being in the response: only a log-only
          SMS driver sends it, so a real provider can never surface a code. */}
      {challenge?.result.devCode ? (
        <AuthHint id={devHintId} mono>
          Dev: code {challenge.result.devCode}
        </AuthHint>
      ) : null}

      <AuthAlert>{message}</AuthAlert>

      <PrimaryButton type="submit" busy={busy} disabled={busy || code.length < OTP_LENGTH}>
        {busy ? 'Verifying…' : 'Verify & continue'}
      </PrimaryButton>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          className="text-[13px] font-[500] text-fg-muted hover:text-fg"
          onClick={() => {
            setStep('phone');
            setCode('');
            clearErrors();
          }}
        >
          Change number
        </button>

        {secondsLeft > 0 ? (
          <span className="text-[12px] text-fg-subtle">
            Resend OTP in <span className="tabular font-[700] text-primary">{formatMmSs(secondsLeft)}</span>
          </span>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => void sendCode()}
            className="text-[13px] font-[600] text-primary hover:underline disabled:opacity-50"
          >
            Resend OTP
          </button>
        )}
      </div>
    </form>
  );
}

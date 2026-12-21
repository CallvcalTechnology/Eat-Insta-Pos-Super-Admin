'use client';

// Email: which service sends every email (sign-in codes and the rest), SMTP or Amazon SES, its
// credentials, and two checks: "Check credentials" (sends nothing) and "Send test email". Shown in
// Admin Settings → Email and in Server Settings → Email. Passwords and secret keys are write-only:
// the server never sends them back, so their fields are empty and "leave empty to keep" applies.

import * as React from 'react';
import { Info, Mail, Save, Send, ShieldCheck } from 'lucide-react';
import { Panel } from '@/components/admin/panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Select } from '@/components/ui/select';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { Toggle } from '@/components/ui/toggle';
import { ApiError } from '@/lib/api/client';
import type { MailProvider, MailSettings, SmtpSecurity } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { formatDateTime } from '@/lib/format';
import { useCheckMail, useMailSettings, useSaveMailSettings, useSendTestMail } from '@/lib/hooks/admin-management';
import { DEFAULT_PORT, type MailDraft, mailChange, mailDraft } from '@/lib/mail-settings';
import { cn } from '@/lib/utils';

/** SES regions; Mumbai first, where the server runs. */
export const SES_REGIONS = [
  { value: 'ap-south-1', label: 'Asia Pacific (Mumbai) ap-south-1' },
  { value: 'ap-southeast-1', label: 'Asia Pacific (Singapore) ap-southeast-1' },
  { value: 'ap-southeast-3', label: 'Asia Pacific (Jakarta) ap-southeast-3' },
  { value: 'me-central-1', label: 'Middle East (UAE) me-central-1' },
  { value: 'eu-west-1', label: 'Europe (Ireland) eu-west-1' },
  { value: 'eu-central-1', label: 'Europe (Frankfurt) eu-central-1' },
  { value: 'us-east-1', label: 'US East (N. Virginia) us-east-1' },
  { value: 'us-west-2', label: 'US West (Oregon) us-west-2' },
  { value: 'sa-east-1', label: 'South America (São Paulo) sa-east-1' },
];

const SECURITY: Array<{ value: SmtpSecurity; label: string }> = [
  { value: 'STARTTLS', label: 'STARTTLS (port 587)' },
  { value: 'TLS', label: 'SSL/TLS (port 465)' },
  { value: 'NONE', label: 'None (not recommended)' },
];

const SENDING: Record<MailSettings['sendingWith'], { label: string; tone: 'success' | 'warning' | 'danger' }> = {
  SES: { label: 'Sending with Amazon SES', tone: 'success' },
  SMTP: { label: 'Sending with SMTP', tone: 'success' },
  SMTP_ENV: { label: 'Sending with the old SMTP setting from the server’s .env', tone: 'warning' },
  NONE: { label: 'Not sending email: sign-in by email code is off', tone: 'danger' },
};

export function MailSettingsPanel() {
  const query = useMailSettings();
  if (query.isLoading) {
    return (
      <Card>
        <LoadingState label="Loading email settings…" />
      </Card>
    );
  }
  if (query.isError || !query.data) {
    return (
      <Card>
        <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
      </Card>
    );
  }
  // A save remounts the form with what the server now holds.
  return <MailForm key={query.data.updatedAt} settings={query.data} />;
}

function MailForm({ settings }: { settings: MailSettings }) {
  const save = useSaveMailSettings();
  const check = useCheckMail();
  const test = useSendTestMail();
  const [draft, setDraft] = React.useState<MailDraft>(() => mailDraft(settings));
  const [testTo, setTestTo] = React.useState('');
  const set = (change: Partial<MailDraft>) => setDraft((d) => ({ ...d, ...change }));
  const change = mailChange(settings, draft);
  const dirty = Object.keys(change).length > 0;
  const errors = save.error instanceof ApiError ? save.error.fieldErrors() : {};
  const sending = SENDING[settings.sendingWith];
  const ses = draft.provider === 'SES';
  const hasKey = settings.accessKeyIdEnding !== null;
  const unreadable = ses ? settings.secretUnreadable : settings.smtpPasswordUnreadable;

  return (
    <div className="space-y-4">
      <Panel icon={Mail} title="Email" subtitle="Which service sends sign-in codes and every other email.">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge tone={sending.tone}>{sending.label}</Badge>
          {unreadable ? <Badge tone="danger">The saved {ses ? 'secret key' : 'password'} can’t be read on this server: enter it again</Badge> : null}
        </div>

        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Toggle label="Send email" checked={draft.enabled} onChange={(enabled) => set({ enabled })} />
            <span className="text-sm text-fg">Send email</span>
          </div>
          <Segmented<MailProvider>
            aria-label="Email service"
            value={draft.provider}
            onChange={(provider) => set({ provider })}
            options={[
              { value: 'SES', label: 'Amazon SES' },
              { value: 'SMTP', label: 'SMTP' },
            ]}
          />
        </div>

        <h3 className="mb-3 text-[12px] font-bold uppercase tracking-wide text-fg-subtle">Sender</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Field label="From address" htmlFor="mail-from" error={errors.fromEmail} hint={ses ? 'A verified address, or any address on a verified domain.' : 'An address your SMTP server may send from.'}>
            <Input id="mail-from" type="email" value={draft.fromEmail} onChange={(e) => set({ fromEmail: e.target.value })} placeholder="no-reply@eatinsta.com" />
          </Field>
          <Field label="From name" htmlFor="mail-name" error={errors.fromName}>
            <Input id="mail-name" value={draft.fromName} maxLength={80} onChange={(e) => set({ fromName: e.target.value })} placeholder="Eatinsta" />
          </Field>
          <Field label="Reply-to" htmlFor="mail-reply" error={errors.replyTo} hint="Optional. Where replies go.">
            <Input id="mail-reply" type="email" value={draft.replyTo} onChange={(e) => set({ replyTo: e.target.value })} />
          </Field>
        </div>

        <h3 className="mb-3 mt-6 text-[12px] font-bold uppercase tracking-wide text-fg-subtle">{ses ? 'Amazon SES' : 'SMTP server'}</h3>
        {ses ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Field label="SES region" htmlFor="ses-region" error={errors.region} hint="Where the sender is verified in SES.">
                <Select id="ses-region" value={draft.region} onValueChange={(region) => set({ region })} options={SES_REGIONS} placeholder="Choose a region" />
              </Field>
              <Field
                label="Access key ID"
                htmlFor="ses-key"
                error={errors.accessKeyId}
                hint={hasKey ? `Saved key ends in ${settings.accessKeyIdEnding}. Enter a new one to replace it.` : 'Optional. Leave empty to use the server’s own AWS role.'}
              >
                <Input
                  id="ses-key"
                  autoComplete="off"
                  spellCheck={false}
                  disabled={draft.removeKey}
                  value={draft.accessKeyId}
                  onChange={(e) => set({ accessKeyId: e.target.value })}
                  placeholder={hasKey ? `••••${settings.accessKeyIdEnding}` : 'AKIA…'}
                />
              </Field>
              <Field
                label="Secret access key"
                htmlFor="ses-secret"
                error={errors.secretAccessKey}
                hint={settings.secretSaved ? 'Saved. Leave empty to keep it.' : 'Needed with an access key ID. Never shown again.'}
              >
                <Input
                  id="ses-secret"
                  type="password"
                  autoComplete="new-password"
                  disabled={draft.removeKey}
                  value={draft.secretAccessKey}
                  onChange={(e) => set({ secretAccessKey: e.target.value })}
                />
              </Field>
            </div>
            {hasKey ? (
              <div className="mt-3 flex items-center gap-3">
                <Toggle label="Remove the saved access key" checked={draft.removeKey} onChange={(removeKey) => set({ removeKey })} />
                <span className="text-sm text-fg-muted">Remove the saved access key and use the server’s AWS role</span>
              </div>
            ) : null}
            <div className="mt-4 flex gap-2 rounded-[10px] bg-surface-sunken p-3 text-[12px] leading-relaxed text-fg-muted">
              <Info size={14} className="mt-0.5 shrink-0" />
              <p>
                A new Amazon SES account is in the <b>sandbox</b>: it only mails addresses you verified in SES. Before going live, request production access in the SES
                console (Account dashboard → Request production access). “Check credentials” tells you which one this account is.
              </p>
            </div>
          </>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Field label="Server" htmlFor="smtp-host" error={errors.smtpHost} hint="e.g. smtp.gmail.com, smtp.zoho.in, email-smtp.ap-south-1.amazonaws.com">
              <Input id="smtp-host" autoComplete="off" spellCheck={false} value={draft.smtpHost} onChange={(e) => set({ smtpHost: e.target.value })} placeholder="smtp.example.com" />
            </Field>
            <Field label="Security" htmlFor="smtp-security" error={errors.smtpSecurity}>
              <Select
                id="smtp-security"
                value={draft.smtpSecurity}
                onValueChange={(v) => {
                  const smtpSecurity = v as SmtpSecurity;
                  // Follow the usual port unless one was typed by hand.
                  const usual = Object.values(DEFAULT_PORT).map(String);
                  set({ smtpSecurity, ...(draft.smtpPort === '' || usual.includes(draft.smtpPort) ? { smtpPort: String(DEFAULT_PORT[smtpSecurity]) } : {}) });
                }}
                options={SECURITY}
              />
            </Field>
            <Field label="Port" htmlFor="smtp-port" error={errors.smtpPort} hint={`Usually ${DEFAULT_PORT[draft.smtpSecurity]}.`}>
              <Input id="smtp-port" type="number" inputMode="numeric" min={1} max={65535} value={draft.smtpPort} onChange={(e) => set({ smtpPort: e.target.value })} placeholder={String(DEFAULT_PORT[draft.smtpSecurity])} />
            </Field>
            <Field label="User name" htmlFor="smtp-user" error={errors.smtpUser} hint="Leave empty if the server needs no login.">
              <Input id="smtp-user" autoComplete="off" spellCheck={false} value={draft.smtpUser} onChange={(e) => set({ smtpUser: e.target.value })} />
            </Field>
            <Field
              label="Password"
              htmlFor="smtp-password"
              error={errors.smtpPassword}
              hint={settings.smtpPasswordSaved ? 'Saved. Leave empty to keep it.' : 'Needed with a user name. Never shown again.'}
            >
              <Input
                id="smtp-password"
                type="password"
                autoComplete="new-password"
                disabled={draft.smtpUser.trim() === ''}
                value={draft.smtpPassword}
                onChange={(e) => set({ smtpPassword: e.target.value })}
              />
            </Field>
          </div>
        )}

        {save.error instanceof ApiError && Object.keys(errors).length === 0 ? <p className="mt-4 text-sm text-danger">{describeError(save.error)}</p> : null}

        <div className="mt-5 flex justify-end">
          <Button variant="primary" disabled={!dirty} loading={save.isPending} onClick={() => save.mutate(change)}>
            <Save /> Save changes
          </Button>
        </div>
      </Panel>

      <Panel icon={ShieldCheck} title="Check and test" subtitle="Both use the saved settings, even while sending is off.">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="flex flex-col gap-3">
            <p className="text-[13px] text-fg-muted">
              {ses ? 'Asks Amazon SES whether it accepts the credentials, and whether the account is out of the sandbox.' : 'Connects to the SMTP server and logs in.'} Sends no email.
            </p>
            <div>
              <Button disabled={dirty} loading={check.isPending} onClick={() => check.mutate()}>
                <ShieldCheck /> Check credentials
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field label="Send a test email to" htmlFor="mail-test" className="flex-1">
              <Input id="mail-test" type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="you@example.com" />
            </Field>
            <Button disabled={testTo.trim() === '' || dirty} loading={test.isPending} onClick={() => test.mutate(testTo.trim())}>
              <Send /> Send test email
            </Button>
          </div>
        </div>
        {dirty ? <p className="mt-2 text-xs text-fg-subtle">Save your changes first.</p> : null}
        {settings.lastTest ? (
          <div className={cn('mt-4 rounded-[10px] p-3 text-sm', settings.lastTest.ok ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>
            <p className="font-semibold">
              {settings.lastTest.ok ? 'Last check passed' : 'Last check failed'} · {formatDateTime(settings.lastTest.at)}
            </p>
            {settings.lastTest.error ? <p className="mt-1 break-words">{settings.lastTest.error}</p> : null}
            {settings.lastTest.note ? <p className="mt-1 break-words text-fg">{settings.lastTest.note}</p> : null}
          </div>
        ) : null}
      </Panel>
    </div>
  );
}

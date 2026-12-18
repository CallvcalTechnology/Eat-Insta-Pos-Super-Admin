'use client';

// Email (Amazon SES): how the server sends sign-in codes. The secret access key is write-only: the
// server never sends it back, so the field is empty and "leave empty to keep" applies.

import * as React from 'react';
import { Mail, Save, Send } from 'lucide-react';
import { Panel } from '@/components/admin/panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { Toggle } from '@/components/ui/toggle';
import { ApiError } from '@/lib/api/client';
import type { MailSettings, MailSettingsChange } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { formatDateTime } from '@/lib/format';
import { useMailSettings, useSaveMailSettings, useSendTestMail } from '@/lib/hooks/admin-management';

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

const SENDING: Record<MailSettings['sendingWith'], { label: string; tone: 'success' | 'warning' | 'danger' }> = {
  SES: { label: 'Sending with Amazon SES', tone: 'success' },
  SMTP_ENV: { label: 'Sending with the server’s SMTP fallback', tone: 'warning' },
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

interface Draft {
  enabled: boolean;
  region: string;
  fromEmail: string;
  fromName: string;
  replyTo: string;
  accessKeyId: string;
  secretAccessKey: string;
  removeKey: boolean;
}

const orNull = (v: string) => (v.trim() === '' ? null : v.trim());

/** Only what changed, in the server's shape. */
export function mailChange(s: MailSettings, d: Draft): MailSettingsChange {
  const out: MailSettingsChange = {};
  if (d.enabled !== s.enabled) out.enabled = d.enabled;
  if (orNull(d.region) !== s.region) out.region = orNull(d.region);
  if (orNull(d.fromEmail) !== s.fromEmail) out.fromEmail = orNull(d.fromEmail);
  if (orNull(d.fromName) !== s.fromName) out.fromName = orNull(d.fromName);
  if (orNull(d.replyTo) !== s.replyTo) out.replyTo = orNull(d.replyTo);
  if (d.removeKey) out.accessKeyId = null;
  else {
    if (d.accessKeyId.trim() !== '') out.accessKeyId = d.accessKeyId.trim();
    if (d.secretAccessKey.trim() !== '') out.secretAccessKey = d.secretAccessKey.trim();
  }
  return out;
}

function MailForm({ settings }: { settings: MailSettings }) {
  const save = useSaveMailSettings();
  const test = useSendTestMail();
  const [draft, setDraft] = React.useState<Draft>({
    enabled: settings.enabled,
    region: settings.region ?? '',
    fromEmail: settings.fromEmail ?? '',
    fromName: settings.fromName ?? '',
    replyTo: settings.replyTo ?? '',
    accessKeyId: '',
    secretAccessKey: '',
    removeKey: false,
  });
  const [testTo, setTestTo] = React.useState('');
  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));
  const change = mailChange(settings, draft);
  const dirty = Object.keys(change).length > 0;
  const errors = save.error instanceof ApiError ? save.error.fieldErrors() : {};
  const sending = SENDING[settings.sendingWith];
  const hasKey = settings.accessKeyIdEnding !== null;

  return (
    <div className="space-y-4">
      <Panel icon={Mail} title="Email (Amazon SES)" subtitle="Sign-in codes are emailed through Amazon SES.">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge tone={sending.tone}>{sending.label}</Badge>
          {settings.secretUnreadable ? (
            <Badge tone="danger">The saved secret can’t be read on this server: enter it again</Badge>
          ) : null}
        </div>

        <div className="mb-4 flex items-center gap-3">
          <Toggle label="Send email with Amazon SES" checked={draft.enabled} onChange={(enabled) => set({ enabled })} />
          <span className="text-sm text-fg">Send email with Amazon SES</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="SES region" htmlFor="ses-region" error={errors.region} hint="Where the sender is verified in SES.">
            <Select
              id="ses-region"
              value={draft.region}
              onValueChange={(region) => set({ region })}
              options={SES_REGIONS}
              placeholder="Choose a region"
            />
          </Field>
          <Field label="From address" htmlFor="ses-from" error={errors.fromEmail} hint="A verified address, or any address on a verified domain.">
            <Input id="ses-from" type="email" value={draft.fromEmail} onChange={(e) => set({ fromEmail: e.target.value })} placeholder="no-reply@eatinsta.com" />
          </Field>
          <Field label="From name" htmlFor="ses-name" error={errors.fromName}>
            <Input id="ses-name" value={draft.fromName} maxLength={80} onChange={(e) => set({ fromName: e.target.value })} placeholder="Eatinsta" />
          </Field>
          <Field label="Reply-to" htmlFor="ses-reply" error={errors.replyTo} hint="Optional. Where replies go.">
            <Input id="ses-reply" type="email" value={draft.replyTo} onChange={(e) => set({ replyTo: e.target.value })} />
          </Field>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Access key ID"
            htmlFor="ses-key"
            error={errors.accessKeyId}
            hint={
              hasKey
                ? `Saved key ends in ${settings.accessKeyIdEnding}. Enter a new one to replace it.`
                : 'Optional. Leave empty to use the server’s own AWS role.'
            }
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

        <div className="mt-4 flex justify-end">
          <Button variant="primary" disabled={!dirty} loading={save.isPending} onClick={() => save.mutate(change)}>
            <Save /> Save changes
          </Button>
        </div>
      </Panel>

      <Panel icon={Send} title="Send a test email" subtitle="Uses the saved settings, even while sending is off.">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field label="Send to" htmlFor="ses-test" className="flex-1">
            <Input id="ses-test" type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="you@example.com" />
          </Field>
          <Button disabled={testTo.trim() === '' || dirty} loading={test.isPending} onClick={() => test.mutate(testTo.trim())}>
            <Send /> Send test email
          </Button>
        </div>
        {dirty ? <p className="mt-2 text-xs text-fg-subtle">Save your changes first.</p> : null}
        {settings.lastTest ? (
          <p className={`mt-3 text-sm ${settings.lastTest.ok ? 'text-success' : 'text-danger'}`}>
            {settings.lastTest.ok ? 'Last test sent' : 'Last test failed'} · {formatDateTime(settings.lastTest.at)}
            {settings.lastTest.error ? ` · ${settings.lastTest.error}` : ''}
          </p>
        ) : null}
      </Panel>
    </div>
  );
}

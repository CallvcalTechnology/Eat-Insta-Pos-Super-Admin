'use client';

// Server Settings (Super Admin only): everything the API used to read from .env, now kept in its
// database (owner, 2026-12-18). Only the database URL stays in .env, and the settings key stays in
// a file on the server, because it seals the secrets saved here and cannot live beside them.
//
// Secrets are write-only: the server never sends one back, so a secret field is empty and shows
// what is saved (its last four characters). The server reads these at start: a saved change waits
// for the Restart button.
//
// Desktop: groups on the left, the chosen group on the right. Narrow screens stack them.

import * as React from 'react';
import {
  AlertTriangle,
  Apple,
  Archive,
  CreditCard,
  FlaskConical,
  Globe,
  Image as ImageIcon,
  ImagePlus,
  KeyRound,
  Mail,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
  UploadCloud,
  type LucideIcon,
} from 'lucide-react';
import { MailSettingsPanel } from '@/components/admin/mail-settings';
import { PageShell } from '@/components/shell/page-shell';
import { useShell } from '@/components/shell/shell-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { Toggle } from '@/components/ui/toggle';
import { ApiError } from '@/lib/api/client';
import type { ServerSetting, ServerSettingGroupId, ServerSettings, ServerSettingTestable } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { formatDateTime } from '@/lib/format';
import { useRestartServer, useSaveServerSettings, useServerSettings, useTestServerSettings } from '@/lib/hooks/admin-management';
import { initialDraft, serverChange, type Draft } from '@/lib/server-settings';
import { cn } from '@/lib/utils';

// A group this console does not know (an older server still sending 'google') gets the key icon.
const ICONS: Partial<Record<string, LucideIcon>> = {
  security: ShieldCheck,
  web: Globe,
  apple: Apple,
  googlePlay: Smartphone,
  razorpay: CreditCard,
  email: Mail,
  installs: UploadCloud,
  sync: RefreshCw,
  backup: Archive,
  storage: ImageIcon,
  images: ImagePlus,
};

export default function ServerSettingsPage() {
  const isSuper = useShell()?.me.role.isSuperAdmin ?? false;
  const query = useServerSettings();
  const [group, setGroup] = React.useState<ServerSettingGroupId>('security');

  let body: React.ReactNode;
  if (!isSuper) {
    body = (
      <Card>
        <ErrorState description="Only a Super Admin can open server settings." />
      </Card>
    );
  } else if (query.isLoading) {
    body = (
      <Card>
        <LoadingState label="Loading server settings…" />
      </Card>
    );
  } else if (query.isError || !query.data) {
    body = (
      <Card>
        <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
      </Card>
    );
  } else {
    body = <Settings data={query.data} group={group} onGroup={setGroup} />;
  }

  return (
    <PageShell title="Server Settings" subtitle="What the API used to read from .env: keys, sign-in, payments and limits">
      <div className="mx-auto w-full max-w-[1180px]">{body}</div>
    </PageShell>
  );
}

function Settings({ data, group, onGroup }: { data: ServerSettings; group: ServerSettingGroupId; onGroup: (g: ServerSettingGroupId) => void }) {
  const current = data.groups.find((g) => g.id === group) ?? data.groups[0]!;
  return (
    <div className="space-y-5">
      <RestartBanner data={data} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav aria-label="Setting groups" className="lg:sticky lg:top-0 lg:self-start">
          <Card className="p-2">
            <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
              {data.groups.map((g) => {
                const Icon = ICONS[g.id] ?? KeyRound;
                const waiting = g.settings.some((s) => s.pending);
                return (
                  <li key={g.id} className="shrink-0">
                    <button
                      type="button"
                      aria-current={g.id === current.id ? 'page' : undefined}
                      onClick={() => onGroup(g.id)}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-start text-[13px] font-semibold transition',
                        g.id === current.id ? 'bg-primary-soft text-primary' : 'text-fg-muted hover:bg-surface-sunken hover:text-fg',
                      )}
                    >
                      <Icon size={15} className="shrink-0" />
                      <span className="flex-1 whitespace-nowrap">{g.label}</span>
                      {waiting ? <span aria-label="Waiting for restart" className="size-2 rounded-full bg-warning" /> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
          <KeyCard data={data} />
        </nav>
        <div className="min-w-0 space-y-4">
          {/* Email's service and credentials apply at once; its limits below wait for a restart. */}
          {current.id === 'email' ? <MailSettingsPanel /> : null}
          {/* A save remounts the form with what the server now holds. */}
          <GroupForm key={`${current.id}:${current.settings.map((s) => s.updatedAt).join()}`} group={current} />
        </div>
      </div>
    </div>
  );
}

function RestartBanner({ data }: { data: ServerSettings }) {
  const restart = useRestartServer();
  const [open, setOpen] = React.useState(false);
  if (!data.restartPending) {
    return (
      <p className="text-[12px] text-fg-subtle">
        The server started {formatDateTime(data.bootedAt)} with the settings below.
      </p>
    );
  }
  return (
    <Card className="flex flex-col gap-3 border-warning/40 bg-warning-soft p-4 sm:flex-row sm:items-center">
      <AlertTriangle size={18} className="shrink-0 text-warning" />
      <p className="flex-1 text-sm text-fg">
        Saved changes wait for a restart. The server read its settings when it started ({formatDateTime(data.bootedAt)}).
      </p>
      {data.canRestart ? (
        <Button variant="primary" loading={restart.isPending} onClick={() => setOpen(true)}>
          <RefreshCw /> Restart server
        </Button>
      ) : (
        <span className="text-[12px] text-fg-muted">Restart it on the server (deploy/server/api.sh).</span>
      )}
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Restart the server?"
        description="Open requests finish first; the API is away for a few seconds. If a saved setting stops it from starting, fix it with deploy/server/ops.sh server-settings."
        confirmLabel="Restart"
        loading={restart.isPending}
        onConfirm={() => restart.mutate(undefined, { onSettled: () => setOpen(false) })}
      />
    </Card>
  );
}

function KeyCard({ data }: { data: ServerSettings }) {
  const where = data.key.source === 'env' ? 'SETTINGS_KEY in the environment' : data.key.file ?? 'derived from the old JWT secret';
  return (
    <Card className="mt-3 hidden p-4 lg:block">
      <div className="mb-1 flex items-center gap-2 text-[12px] font-bold text-fg">
        <KeyRound size={13} /> Settings key
      </div>
      <p className="text-[12px] leading-relaxed text-fg-muted">
        Secrets here are sealed with a key file kept on the server, never in this database: <span className="break-all font-mono">{where}</span>. Keep a copy of it
        somewhere safe. Without it every secret must be entered again.
      </p>
    </Card>
  );
}

function GroupForm({ group }: { group: ServerSettings['groups'][number] }) {
  const save = useSaveServerSettings();
  const test = useTestServerSettings();
  const [draft, setDraft] = React.useState<Draft>(() => initialDraft(group.settings));
  const change = serverChange(group.settings, draft);
  const dirty = Object.keys(change).length > 0;
  const errors = save.error instanceof ApiError ? save.error.fieldErrors() : {};
  const Icon = ICONS[group.id] ?? KeyRound;
  const set = (name: string, next: Partial<Draft[string]>) => setDraft((d) => ({ ...d, [name]: { ...d[name]!, ...next } }));

  return (
    <div className="min-w-0 space-y-4">
      <Card className="p-5">
        <div className="mb-5 flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft text-primary">
            <Icon size={16} />
          </span>
          <div className="flex-1">
            <h2 className="text-[14px] font-extrabold tracking-tight text-fg">{group.id === 'email' ? 'Sign-in code limits' : group.label}</h2>
            <p className="text-[12px] text-fg-muted">{group.id === 'email' ? 'How long an emailed code works and how many may be sent. Applies after a restart.' : group.description}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-x-5 gap-y-4 xl:grid-cols-2">
          {group.settings.map((s) => (
            <SettingField
              key={s.name}
              setting={s}
              draft={draft[s.name]!}
              error={errors[s.name]}
              onChange={(next) => set(s.name, next)}
            />
          ))}
        </div>

        {save.error instanceof ApiError && Object.keys(errors).length === 0 ? (
          <p className="mt-4 text-sm text-danger">{describeError(save.error)}</p>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-3">
          {dirty ? <span className="text-[12px] text-fg-subtle">Applies after a restart.</span> : null}
          <Button variant="primary" disabled={!dirty} loading={save.isPending} onClick={() => save.mutate(change)}>
            <Save /> Save changes
          </Button>
        </div>
      </Card>

      {group.testable ? (
        <Card className="p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <FlaskConical size={16} className="shrink-0 text-primary" />
            <div className="flex-1">
              <h3 className="text-[13px] font-bold text-fg">Test the saved {group.label} settings</h3>
              <p className="text-[12px] text-fg-muted">Calls {group.label} with what is saved here, before a restart puts it to use.</p>
            </div>
            <Button disabled={dirty} loading={test.isPending} onClick={() => test.mutate(group.id as ServerSettingTestable)}>
              <FlaskConical /> Test
            </Button>
          </div>
          {dirty ? <p className="mt-2 text-xs text-fg-subtle">Save your changes first.</p> : null}
          {group.lastTest ? (
            <p className={cn('mt-3 text-sm', group.lastTest.ok ? 'text-success' : 'text-danger')}>
              {group.lastTest.ok ? 'Last test passed' : 'Last test failed'} · {formatDateTime(group.lastTest.at)}
              {group.lastTest.error ? ` · ${group.lastTest.error}` : ''}
            </p>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}

function SettingField({
  setting: s,
  draft,
  error,
  onChange,
}: {
  setting: ServerSetting;
  draft: { text: string; clear: boolean };
  error: string | undefined;
  onChange: (next: Partial<{ text: string; clear: boolean }>) => void;
}) {
  const id = `setting-${s.name}`;
  const wide = s.kind === 'pem' || s.kind === 'json' || s.kind === 'list';
  const badges = (
    <span className="inline-flex gap-1">
      {s.pending ? <Badge tone="warning">Waiting for restart</Badge> : null}
      {s.unreadable ? <Badge tone="danger">Can’t be read: enter it again</Badge> : null}
    </span>
  );
  const savedHint = s.secret
    ? s.saved
      ? `Saved${s.hint ? ` (${s.kind === 'json' ? s.hint : `ends ${s.hint}`})` : ''}. Leave empty to keep it.`
      : s.generated
        ? 'Made automatically on the first start.'
        : 'Not set.'
    : s.defaultText
      ? `Default: ${s.defaultText}.`
      : '';
  const hint = [s.help, savedHint].filter(Boolean).join(' ');

  let control: React.ReactNode;
  if (s.kind === 'bool') {
    const on = draft.text === 'true';
    control = (
      <div className="flex items-center gap-3 pt-1">
        <Toggle label={s.label} checked={on} disabled={draft.clear} onChange={(v) => onChange({ text: v ? 'true' : 'false' })} />
        <span className="text-sm text-fg">{draft.text === '' ? 'Not set' : on ? 'On' : 'Off'}</span>
      </div>
    );
  } else if (s.kind === 'pem' || s.kind === 'json') {
    control = (
      <Textarea
        id={id}
        rows={5}
        spellCheck={false}
        autoComplete="off"
        disabled={draft.clear}
        className="font-mono"
        value={draft.text}
        placeholder={s.saved ? '•••• saved — paste a new one to replace it' : s.kind === 'pem' ? '-----BEGIN PRIVATE KEY-----' : '{ "type": "service_account", … }'}
        onChange={(e) => onChange({ text: e.target.value })}
      />
    );
  } else {
    control = (
      <Input
        id={id}
        type={s.secret ? 'password' : s.kind === 'number' ? 'number' : 'text'}
        inputMode={s.kind === 'number' ? 'numeric' : undefined}
        autoComplete={s.secret ? 'new-password' : 'off'}
        spellCheck={false}
        disabled={draft.clear}
        value={draft.text}
        placeholder={s.secret && s.saved ? `••••${s.hint && s.kind === 'secret' ? s.hint : ''}` : (s.defaultText ?? '')}
        onChange={(e) => onChange({ text: e.target.value })}
      />
    );
  }

  return (
    <div className={cn(wide && 'xl:col-span-2')}>
      <Field label={s.label} htmlFor={id} error={error} hint={hint}>
        {control}
      </Field>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1">
          <code className="text-[11px] text-fg-subtle">{s.name}</code>
          {badges}
        </span>
        {s.saved && !s.generated ? (
          <label className="flex items-center gap-2 text-[12px] text-fg-muted">
            <Toggle label={`Clear ${s.label}`} checked={draft.clear} onChange={(clear) => onChange({ clear })} />
            Clear
          </label>
        ) : null}
      </div>
    </div>
  );
}


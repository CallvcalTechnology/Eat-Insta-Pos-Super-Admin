'use client';

// Admin Settings. Callvcal's page is a mock-up (nothing is saved); only what pos-backend really
// enforces is here. A setting earns its place when the server acts on it. The One-time payment tab
// (pos-backend D77) needs the `subscriptions` permission, as its routes do.

import * as React from 'react';
import { CloudUpload, FlaskConical, IndianRupee, Mail, Save, ScrollText, ShieldCheck } from 'lucide-react';
import { DailyCopyPanel } from '@/components/admin/daily-copy-settings';
import { Panel, PanelPage } from '@/components/admin/panel';
import { PasskeysPanel } from '@/components/admin/passkeys-panel';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { ErrorState, LoadingState } from '@/components/ui/states';
import type { AdminSettings, AdminSettingsChange } from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { useAdminSettings, useSaveSettings } from '@/lib/hooks/admin-management';
import { useAdmin } from '@/lib/session';
import { MailSettingsPanel } from '@/components/admin/mail-settings';
import { TestEmailsPanel } from '@/components/admin/test-emails';
import { OneTimePaymentPanel } from '@/components/subscriptions/one-time-payment-panel';
import { AppPurchasePanel, PageLocksPanel, StorePaymentPanel } from '@/components/subscriptions/store-payment-panels';

const TABS = [
  { id: 'security', label: 'Security', icon: ShieldCheck },
  { id: 'retention', label: 'Retention', icon: ScrollText },
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'test-emails', label: 'Test emails', icon: FlaskConical },
  { id: 'daily-copy', label: 'Daily copy', icon: CloudUpload },
];
const ONE_TIME_TAB = { id: 'one-time-payment', label: 'One-time payment', icon: IndianRupee };

const SESSION = [
  { value: '1', label: '1 hour' },
  { value: '8', label: '8 hours' },
  { value: '24', label: '24 hours' },
  { value: '168', label: '7 days' },
  { value: '720', label: '30 days' },
];
const FOREVER = 'forever';
const AUDIT = [
  { value: '90', label: '90 days' },
  { value: '365', label: '1 year' },
  { value: '1095', label: '3 years' },
  { value: FOREVER, label: 'Forever' },
];
const API = [
  { value: '1', label: '1 day' },
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
];

export default function AdminSettingsPage() {
  const { me } = useAdmin();
  // An admin with `subscriptions` but not `settings` opens this page for the One-time payment tab only.
  const canSettings = me?.permissions.includes('settings') ?? true;
  const canPayments = me?.permissions.includes('subscriptions') ?? false;
  const tabs = [...(canSettings ? TABS : []), ...(canPayments ? [ONE_TIME_TAB] : [])];
  const [chosen, setTab] = React.useState<string | null>(null);
  const tab = chosen && tabs.some((t) => t.id === chosen) ? chosen : (tabs[0]?.id ?? 'security');
  // Asked only once it is known that this admin may read them.
  const query = useAdminSettings(me !== undefined && canSettings);
  return (
    <PanelPage
      title="Admin Settings"
      subtitle={
        canSettings && canPayments
          ? 'Console security, how long records are kept, how email is sent, test emails, the daily copy, and the one-time payment'
          : canPayments
            ? 'The one-time payment, and what the app shows around paying'
            : 'Console security, how long records are kept, how email is sent, test emails, and the daily copy'
      }
      tabs={tabs}
      tab={tab}
      onTab={setTab}
    >
      {tab === ONE_TIME_TAB.id && canPayments ? (
        <>
          <OneTimePaymentPanel />
          <StorePaymentPanel />
          <AppPurchasePanel />
          <PageLocksPanel />
        </>
      ) : tab === 'email' ? (
        <MailSettingsPanel />
      ) : tab === 'test-emails' ? (
        <TestEmailsPanel />
      ) : tab === 'daily-copy' ? (
        <DailyCopyPanel />
      ) : query.isLoading ? (
        <Card>
          <LoadingState label="Loading settings…" />
        </Card>
      ) : query.isError || !query.data ? (
        <Card>
          <ErrorState description={describeError(query.error)} onRetry={() => void query.refetch()} />
        </Card>
      ) : (
        // A save elsewhere remounts the form with what the server now holds.
        <SettingsForm key={query.data.updatedAt} settings={query.data} tab={tab} />
      )}
      {tab === 'security' && me !== undefined && canSettings ? <PasskeysPanel /> : null}
    </PanelPage>
  );
}

function SettingsForm({ settings, tab }: { settings: AdminSettings; tab: string }) {
  const save = useSaveSettings();
  const [draft, setDraft] = React.useState<AdminSettingsChange>({});
  const now = { ...settings, ...draft };
  const dirty = (Object.keys(draft) as Array<keyof AdminSettingsChange>).some((k) => draft[k] !== settings[k]);
  const set = (change: AdminSettingsChange) => setDraft((d) => ({ ...d, ...change }));

  const saveRow = (
    <div className="mt-4 flex justify-end">
      <Button variant="primary" disabled={!dirty} loading={save.isPending} onClick={() => save.mutate(draft, { onSuccess: () => setDraft({}) })}>
        <Save /> Save changes
      </Button>
    </div>
  );

  if (tab === 'security') {
    return (
      <Panel icon={ShieldCheck} title="Security" subtitle="Protect the admin console.">
        <Field label="Session timeout" htmlFor="session-hours" hint="An admin signs in again this long after signing in. Their store app stays signed in.">
          <Select
            id="session-hours"
            className="sm:max-w-xs"
            value={String(now.sessionHours)}
            onValueChange={(v) => set({ sessionHours: Number(v) })}
            options={SESSION}
          />
        </Field>
        {saveRow}
      </Panel>
    );
  }
  return (
    <Panel icon={ScrollText} title="Retention" subtitle="How long records are kept before they are deleted for good.">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Audit retention" htmlFor="audit-days" hint="Admin Activity and Audit Logs.">
          <Select
            id="audit-days"
            value={now.auditRetentionDays === null ? FOREVER : String(now.auditRetentionDays)}
            onValueChange={(v) => set({ auditRetentionDays: v === FOREVER ? null : Number(v) })}
            options={AUDIT}
          />
        </Field>
        <Field label="API log retention" htmlFor="api-days" hint="API Logs.">
          <Select
            id="api-days"
            value={String(now.apiLogRetentionDays)}
            onValueChange={(v) => set({ apiLogRetentionDays: Number(v) })}
            options={API}
          />
        </Field>
      </div>
      {saveRow}
    </Panel>
  );
}
